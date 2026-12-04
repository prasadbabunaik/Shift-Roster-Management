"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import type { Role, ShiftCategory, UnavailabilityType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { act, str } from "@/lib/action";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createSession, destroySession, requireUser, VIEW_AS_COOKIE, VIEW_AS_ROLES, type CurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { UserError } from "@/lib/errors";
import { applyLeave, cancelLeave, decideLeave } from "@/lib/leave";
import { cancelReplacementRequest, createReplacementRequest, decideAttempt, retryExhausted } from "@/lib/replacement";
import { addAssignment, cancelAssignment, overrideReassign, retimeShiftType } from "@/lib/roster";
import { checkCoverage, generateRoster, OFF, parsePattern } from "@/lib/rotation";
import { getSettings, PRIORITY_RULES, saveSettings, type PriorityRule, type Settings } from "@/lib/settings";
import { dateOnly, parseLocalDateTime } from "@/lib/time";
import { cancelPosting, createPosting, decidePosting } from "@/lib/posting";

const actor = (u: CurrentUser) => ({ id: u.id, name: u.name, roles: u.roles as string[] });

// ---------- Auth ----------
export async function login(_: unknown, f: FormData) {
  const email = str(f, "email").toLowerCase();
  const user = await prisma.employee.findUnique({ where: { email } });
  const ok = user?.active && user.passwordHash && (await bcrypt.compare(str(f, "password"), user.passwordHash));
  if (!ok || !user) {
    await audit({ entity: "Auth", entityId: email || "-", action: "LOGIN_FAILED" });
    return { error: "Invalid email or password." };
  }
  await createSession(user.id);
  await audit({ entity: "Auth", entityId: user.id, action: "LOGIN", actor: { id: user.id, name: user.name } });
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

/** Administrator "View as" another role (menus and permissions follow it). Empty value returns to admin. */
export async function setViewAsAction(role: string) {
  const u = await requireUser();
  if (!u.realRoles.includes("ADMIN")) throw new Error("Only administrators can view as another role.");
  const c = await cookies();
  const next = (VIEW_AS_ROLES as readonly string[]).includes(role) ? role : null;
  if (next) c.set(VIEW_AS_COOKIE, next, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 12 * 3600 });
  else c.delete(VIEW_AS_COOKIE);
  await audit({ entity: "Auth", entityId: u.id, action: next ? "VIEW_AS" : "VIEW_AS_END", actor: actor(u), newStatus: next ?? "ADMIN" });
  revalidatePath("/", "layout");
}

export async function changePassword(f: FormData) {
  const u = await requireUser();
  await act(async () => {
    const cur = str(f, "current");
    const next = str(f, "next");
    if (!u.passwordHash || !(await bcrypt.compare(cur, u.passwordHash))) throw new UserError("Current password is incorrect.");
    if (next.length < 10) throw new UserError("New password must be at least 10 characters.");
    await prisma.employee.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
    await audit({ entity: "Employee", entityId: u.id, action: "PASSWORD_CHANGED", actor: actor(u) });
    return "Password changed.";
  });
}

// ---------- Leave ----------
export async function applyLeaveAction(f: FormData) {
  const u = await requireUser();
  await act(async () => {
    await applyLeave({ actor: actor(u), leaveType: str(f, "leaveType"), from: str(f, "from"), to: str(f, "to"), reason: str(f, "reason") });
    return "Leave application submitted and forwarded to your HoD.";
  });
}

export async function cancelLeaveAction(f: FormData) {
  const u = await requireUser();
  await act(async () => {
    await cancelLeave(str(f, "id"), actor(u));
    return "Leave cancelled.";
  });
}

async function decideLeaveImpl(f: FormData, approve: boolean) {
  // Authorisation is per item (HoD, active delegate or admin) and enforced in decideLeave.
  const u = await requireUser();
  await act(async () => {
    const r = await decideLeave({ leaveId: str(f, "id"), approve, remarks: str(f, "remarks"), actor: actor(u) });
    return approve
      ? `Leave approved.${r.replacements ? ` ${r.replacements} shift replacement request(s) initiated automatically.` : ""}`
      : "Leave rejected.";
  });
}
export async function approveLeaveAction(f: FormData) {
  await decideLeaveImpl(f, true);
}
export async function rejectLeaveAction(f: FormData) {
  await decideLeaveImpl(f, false);
}

// ---------- Availability ----------
export async function addUnavailabilityAction(f: FormData) {
  const u = await requireUser();
  await act(async () => {
    const start = parseLocalDateTime(str(f, "start"));
    const end = parseLocalDateTime(str(f, "end"));
    if (end <= start) throw new UserError("End must be after start.");
    const type = str(f, "type") as UnavailabilityType;
    const employeeId = str(f, "employeeId") && u.roles.includes("ADMIN") ? str(f, "employeeId") : u.id;
    const row = await prisma.unavailability.create({ data: { employeeId, type, start, end, note: str(f, "note") || null } });
    await audit({ entity: "Unavailability", entityId: row.id, action: "CREATED", actor: actor(u), remarks: `${type} ${str(f, "start")} → ${str(f, "end")}` });
    const conflicts = await prisma.shiftAssignment.count({ where: { employeeId, status: "ACTIVE", startsAt: { lt: end }, endsAt: { gt: start } } });
    return conflicts
      ? `Saved. Note: this overlaps ${conflicts} rostered shift(s) — raise a replacement request for them.`
      : "Unavailability saved.";
  });
}

export async function deleteUnavailabilityAction(f: FormData) {
  const u = await requireUser();
  await act(async () => {
    const row = await prisma.unavailability.findUnique({ where: { id: str(f, "id") } });
    if (!row || (row.employeeId !== u.id && !u.roles.includes("ADMIN"))) throw new UserError("Not found.");
    await prisma.unavailability.delete({ where: { id: row.id } });
    await audit({ entity: "Unavailability", entityId: row.id, action: "DELETED", actor: actor(u) });
    return "Removed.";
  });
}

// ---------- Replacement ----------
export async function requestReplacementAction(f: FormData) {
  const u = await requireUser();
  let id = "";
  await act(
    async () => {
      id = await createReplacementRequest({ assignmentId: str(f, "assignmentId"), reason: str(f, "reason"), actor: actor(u) });
      return "Replacement request raised; the most suitable eligible employee has been proposed.";
    },
    () => `/replacements/${id}`,
  );
}

async function decideAttemptImpl(f: FormData, approve: boolean) {
  const u = await requireUser();
  await act(async () => {
    await decideAttempt({ attemptId: str(f, "id"), approve, remarks: str(f, "remarks"), actor: actor(u) });
    return approve ? "Replacement approved; roster updated." : "Rejected. The next eligible employee has been proposed (if any).";
  });
}
export async function approveAttemptAction(f: FormData) {
  await decideAttemptImpl(f, true);
}
export async function rejectAttemptAction(f: FormData) {
  await decideAttemptImpl(f, false);
}

export async function cancelReplacementAction(f: FormData) {
  const u = await requireUser();
  await act(async () => {
    await cancelReplacementRequest(str(f, "id"), actor(u), str(f, "remarks"));
    return "Request cancelled.";
  });
}

export async function retryReplacementAction(f: FormData) {
  const u = await requireUser("SHIFT_INCHARGE");
  await act(async () => {
    await retryExhausted(str(f, "id"), actor(u));
    return "Search re-run.";
  });
}

// ---------- Roster ----------
export async function addAssignmentAction(f: FormData) {
  const u = await requireUser("ADMIN", "SHIFT_INCHARGE");
  await act(async () => {
    await addAssignment({
      date: str(f, "date"),
      shiftTypeId: str(f, "shiftTypeId"),
      employeeId: str(f, "employeeId"),
      category: str(f, "category") as ShiftCategory,
      overrideReason: str(f, "overrideReason"),
      actor: actor(u),
    });
    return "Assignment added.";
  });
}

export async function cancelAssignmentAction(f: FormData) {
  const u = await requireUser("ADMIN", "SHIFT_INCHARGE");
  await act(async () => {
    await cancelAssignment(str(f, "id"), str(f, "reason"), actor(u));
    return "Assignment removed.";
  });
}

export async function overrideAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    await overrideReassign(str(f, "id"), str(f, "employeeId"), str(f, "reason"), actor(u));
    return "Shift reassigned by manual override.";
  });
}

// ---------- Notifications ----------
export async function markAllReadAction() {
  const u = await requireUser();
  await act(async () => {
    await prisma.notification.updateMany({ where: { userId: u.id, read: false }, data: { read: true } });
    return "All notifications marked as read.";
  });
}

// ---------- Admin: masters ----------
export async function saveEmployeeAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const id = str(f, "id");
    const roles = (["EMPLOYEE", "HOD", "SHIFT_INCHARGE", "ADMIN"] as Role[]).filter((r) => f.get(`role_${r}`));
    const weeklyOff = str(f, "weeklyOff");
    const data = {
      empCode: str(f, "empCode"),
      name: str(f, "name"),
      email: str(f, "email").toLowerCase(),
      designation: str(f, "designation"),
      departmentId: str(f, "departmentId"),
      roles: roles.length ? roles : (["EMPLOYEE"] as Role[]),
      eligibleWorking: !!f.get("eligibleWorking"),
      eligibleInCharge: !!f.get("eligibleInCharge"),
      weeklyOff: weeklyOff === "" ? null : Number(weeklyOff),
      active: !!f.get("active"),
    };
    if (!data.empCode || !data.name || !data.email || !data.departmentId) throw new UserError("Code, name, email and department are required.");
    const pw = str(f, "password");
    if (pw && pw.length < 10) throw new UserError("Password must be at least 10 characters.");
    const before = id ? await prisma.employee.findUnique({ where: { id } }) : null;
    try {
      const saved = id
        ? await prisma.employee.update({ where: { id }, data: { ...data, ...(pw ? { passwordHash: await bcrypt.hash(pw, 10) } : {}) } })
        : await prisma.employee.create({ data: { ...data, passwordHash: pw ? await bcrypt.hash(pw, 10) : null } });
      await audit({
        entity: "Employee",
        entityId: saved.id,
        action: id ? "UPDATED" : "CREATED",
        actor: actor(u),
        subjectName: saved.name,
        data: { before: before ? { ...before, passwordHash: undefined, createdAt: undefined } : null, after: { ...data } } as never,
      });
    } catch (e) {
      if ((e as { code?: string }).code === "P2002") throw new UserError("Employee code or email already exists.");
      throw e;
    }
    return "Employee saved.";
  }, "/admin/employees");
}

export async function saveDepartmentAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const id = str(f, "id");
    const data = { code: str(f, "code"), name: str(f, "name"), hodId: str(f, "hodId") || null };
    if (!data.code || !data.name) throw new UserError("Code and name are required.");
    try {
      const d = id ? await prisma.department.update({ where: { id }, data }) : await prisma.department.create({ data });
      if (data.hodId) {
        const hod = await prisma.employee.findUniqueOrThrow({ where: { id: data.hodId } });
        if (!hod.roles.includes("HOD")) await prisma.employee.update({ where: { id: hod.id }, data: { roles: { push: "HOD" } } });
      }
      await audit({ entity: "Department", entityId: d.id, action: id ? "UPDATED" : "CREATED", actor: actor(u), data });
    } catch (e) {
      if ((e as { code?: string }).code === "P2002") throw new UserError("Department code exists, or that employee is already HoD of another department.");
      throw e;
    }
    return "Department saved.";
  });
}

export async function saveShiftTypeAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const id = str(f, "id");
    const data = {
      code: str(f, "code"),
      name: str(f, "name"),
      startTime: str(f, "startTime"),
      endTime: str(f, "endTime"),
      requiredWorking: Number(str(f, "requiredWorking") || 0),
      requiredInCharge: Number(str(f, "requiredInCharge") || 0),
      sortOrder: Number(str(f, "sortOrder") || 0),
      active: !!f.get("active"),
    };
    if (!/^\d{2}:\d{2}$/.test(data.startTime) || !/^\d{2}:\d{2}$/.test(data.endTime)) throw new UserError("Times must be HH:MM.");
    const before = id ? await prisma.shiftType.findUnique({ where: { id } }) : null;
    const s = id ? await prisma.shiftType.update({ where: { id }, data }) : await prisma.shiftType.create({ data });
    await audit({ entity: "ShiftType", entityId: s.id, action: id ? "UPDATED" : "CREATED", actor: actor(u), data: { before, after: data } as never });
    if (before && (before.startTime !== data.startTime || before.endTime !== data.endTime)) {
      const r = await retimeShiftType(s.id, actor(u));
      return `Shift saved. ${r.changed} upcoming assignment(s) moved to ${data.startTime}–${data.endTime}.` +
        (r.clashes.length ? ` WARNING: the new timings overlap other shifts for ${r.clashes.length} employee-day(s) (see audit trail) — fix those in the roster.` : "");
    }
    return id ? "Shift saved." : "Shift created.";
  });
}

export async function saveHolidayAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const h = await prisma.holiday.upsert({
      where: { date: dateOnly(str(f, "date")) },
      create: { date: dateOnly(str(f, "date")), name: str(f, "name") },
      update: { name: str(f, "name") },
    });
    await audit({ entity: "Holiday", entityId: h.id, action: "SAVED", actor: actor(u), remarks: `${str(f, "date")} ${str(f, "name")}` });
    return "Holiday saved.";
  });
}

export async function deleteHolidayAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    await prisma.holiday.delete({ where: { id: str(f, "id") } });
    await audit({ entity: "Holiday", entityId: str(f, "id"), action: "DELETED", actor: actor(u) });
    return "Holiday removed.";
  });
}

export async function saveDelegationAction(f: FormData) {
  const u = await requireUser("ADMIN", "HOD");
  await act(async () => {
    const departmentId = str(f, "departmentId");
    if (!u.roles.includes("ADMIN") && u.headOf?.id !== departmentId) throw new UserError("You can only delegate for your own department.");
    const start = dateOnly(str(f, "startDate"));
    const end = dateOnly(str(f, "endDate"));
    if (end < start) throw new UserError("End date must be on or after start date.");
    const d = await prisma.hodDelegation.create({
      data: { departmentId, delegateId: str(f, "delegateId"), startDate: start, endDate: end, remarks: str(f, "remarks") || null },
    });
    await audit({ entity: "HodDelegation", entityId: d.id, action: "CREATED", actor: actor(u), data: { departmentId, delegateId: d.delegateId, start: str(f, "startDate"), end: str(f, "endDate") } });
    return "Delegation saved.";
  });
}

export async function deleteDelegationAction(f: FormData) {
  const u = await requireUser("ADMIN", "HOD");
  await act(async () => {
    const d = await prisma.hodDelegation.findUnique({ where: { id: str(f, "id") } });
    if (!d || (!u.roles.includes("ADMIN") && u.headOf?.id !== d.departmentId)) throw new UserError("Not found.");
    await prisma.hodDelegation.delete({ where: { id: d.id } });
    await audit({ entity: "HodDelegation", entityId: d.id, action: "DELETED", actor: actor(u) });
    return "Delegation removed.";
  });
}

export async function saveSettingsAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const before = await getSettings();
    const num = (k: string, min: number, max: number) => {
      const v = Number(str(f, k));
      if (!Number.isFinite(v) || v < min || v > max) throw new UserError(`${k} must be between ${min} and ${max}.`);
      return v;
    };
    const rules = [1, 2, 3].map((i) => str(f, `rule${i}`)).filter((r): r is PriorityRule => r in PRIORITY_RULES);
    if (!rules.length) throw new UserError("At least one priority rule is required.");
    if (new Set(rules).size !== rules.length) throw new UserError("Each priority rule may only appear once.");
    const next: Settings = {
      ...before,
      referenceStartDate: dateOnly(str(f, "referenceStartDate")).toISOString().slice(0, 10),
      restPeriodHours: num("restPeriodHours", 0, 48),
      approvalReminderHours: num("approvalReminderHours", 1, 168),
      approvalEscalationHours: num("approvalEscalationHours", 1, 336),
      shiftReminderHours: num("shiftReminderHours", 1, 72),
      priorityRules: rules,
      countScheduledDuties: !!f.get("countScheduledDuties"),
      approverMode: str(f, "approverMode") === "REQUESTER_HOD" ? "REQUESTER_HOD" : "CANDIDATE_HOD",
      weeklyOffBlocksAvailability: !!f.get("weeklyOffBlocksAvailability"),
      holidaysBlockAvailability: !!f.get("holidaysBlockAvailability"),
    };
    if (next.approvalEscalationHours <= next.approvalReminderHours) throw new UserError("Escalation must be later than the reminder.");
    await saveSettings(next, u.id);
    await audit({ entity: "Settings", entityId: "global", action: "UPDATED", actor: actor(u), data: { before, after: next } as never });
    return "Configuration saved.";
  });
}

// ---------- Admin: rotation & teams ----------
export async function saveRotationAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const before = await getSettings();
    const pattern = parsePattern(str(f, "pattern"));
    const codes = (await prisma.shiftType.findMany({ where: { active: true } })).map((t) => t.code);
    const bad = pattern.filter((c) => c !== OFF && !codes.includes(c));
    if (pattern.length < 2 || pattern.length > 42) throw new UserError("Pattern must have 2–42 entries.");
    if (bad.length) throw new UserError(`Unknown shift code(s): ${[...new Set(bad)].join(", ")}. Use ${codes.join(", ")} or OFF.`);
    const anchor = dateOnly(str(f, "anchor")).toISOString().slice(0, 10);
    await saveSettings({ rotationPattern: pattern, rotationAnchorDate: anchor }, u.id);
    await audit({ entity: "Settings", entityId: "rotation", action: "UPDATED", actor: actor(u), remarks: `${before.rotationPattern.join(" ")} (from ${before.rotationAnchorDate}) → ${pattern.join(" ")} (from ${anchor})` });
    const teams = await prisma.shiftTeam.findMany();
    const problems = checkCoverage(pattern, teams, codes);
    return `Rotation saved.${problems.length ? ` Coverage warning: ${problems.slice(0, 3).join("; ")}${problems.length > 3 ? "…" : ""}` : ""}`;
  });
}

export async function saveTeamAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const id = str(f, "id");
    const data = { name: str(f, "name"), offsetDays: Number(str(f, "offsetDays") || 0) };
    if (!data.name) throw new UserError("Team name is required.");
    if (!Number.isInteger(data.offsetDays) || data.offsetDays < 0 || data.offsetDays > 41) throw new UserError("Offset must be 0–41 days.");
    try {
      const t = id ? await prisma.shiftTeam.update({ where: { id }, data }) : await prisma.shiftTeam.create({ data });
      await audit({ entity: "ShiftTeam", entityId: t.id, action: id ? "UPDATED" : "CREATED", actor: actor(u), data });
    } catch (e) {
      if ((e as { code?: string }).code === "P2002") throw new UserError("A team with that name already exists.");
      throw e;
    }
    return "Team saved. Generate the roster to apply changes to future dates.";
  });
}

export async function deleteTeamAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const t = await prisma.shiftTeam.delete({ where: { id: str(f, "id") } });
    await audit({ entity: "ShiftTeam", entityId: t.id, action: "DELETED", actor: actor(u), remarks: t.name });
    return "Team removed. Already generated assignments are unchanged.";
  });
}

export async function addTeamMemberAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const teamId = str(f, "teamId");
    const employeeId = str(f, "employeeId");
    const category = str(f, "category") as ShiftCategory;
    const e = await prisma.employee.findUniqueOrThrow({ where: { id: employeeId } });
    if (category === "IN_CHARGE" && !e.eligibleInCharge) throw new UserError(`${e.name} is not eligible for Shift In-charge duty.`);
    if (category === "WORKING" && !e.eligibleWorking) throw new UserError(`${e.name} is not eligible for working-level duty.`);
    const existing = await prisma.shiftTeamMember.findUnique({ where: { employeeId }, include: { team: true } });
    if (existing) throw new UserError(`${e.name} is already in ${existing.team.name}. Remove them there first.`);
    await prisma.shiftTeamMember.create({ data: { teamId, employeeId, category } });
    await audit({ entity: "ShiftTeam", entityId: teamId, action: "MEMBER_ADDED", actor: actor(u), subjectName: e.name, remarks: category });
    return `${e.name} added.`;
  });
}

export async function removeTeamMemberAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const m = await prisma.shiftTeamMember.delete({ where: { id: str(f, "id") }, include: { employee: true } });
    await audit({ entity: "ShiftTeam", entityId: m.teamId, action: "MEMBER_REMOVED", actor: actor(u), subjectName: m.employee.name });
    return `${m.employee.name} removed from team. Their already generated shifts are unchanged.`;
  });
}

export async function generateRosterAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const r = await generateRoster(str(f, "from"), str(f, "to"), actor(u));
    return `Roster generated: ${r.created} assignment(s) created, ${r.skipped.length} skipped${r.skipped.length ? ` (e.g. ${r.skipped.slice(0, 3).join("; ")}) — full list in the audit trail` : ""}.`;
  });
}

// ---------- Shift duty (region postings) ----------
export async function addPostingAction(f: FormData) {
  const u = await requireUser();
  await act(async () => {
    const p = await createPosting({ actor: actor(u), employeeId: str(f, "employeeId") || u.id, region: str(f, "region"), from: str(f, "from"), to: str(f, "to"), purpose: str(f, "purpose") });
    return p.status === "APPROVED" ? "Shift duty recorded and approved." : "Shift duty entered and sent to the HoD for approval.";
  });
}

async function decidePostingImpl(f: FormData, approve: boolean) {
  const u = await requireUser();
  await act(async () => {
    await decidePosting({ id: str(f, "id"), approve, remarks: str(f, "remarks"), actor: actor(u) });
    return approve ? "Shift duty approved." : "Shift duty rejected.";
  });
}
export async function approvePostingAction(f: FormData) {
  await decidePostingImpl(f, true);
}
export async function rejectPostingAction(f: FormData) {
  await decidePostingImpl(f, false);
}

export async function cancelPostingAction(f: FormData) {
  const u = await requireUser();
  await act(async () => {
    await cancelPosting(str(f, "id"), actor(u));
    return "Shift duty entry cancelled.";
  });
}

export async function saveRegionsAction(f: FormData) {
  const u = await requireUser("ADMIN");
  await act(async () => {
    const regions = [...new Set(str(f, "regions").split(/[\n,]/).map((x) => x.trim()).filter(Boolean))];
    if (!regions.length) throw new UserError("Enter at least one region.");
    if (regions.some((r) => r.length > 40)) throw new UserError("Region names must be 40 characters or fewer.");
    const before = (await getSettings()).shiftRegions;
    await saveSettings({ shiftRegions: regions }, u.id);
    await audit({ entity: "Settings", entityId: "shiftRegions", action: "UPDATED", actor: actor(u), remarks: `${before.join(", ")} → ${regions.join(", ")}` });
    return "Regions saved.";
  });
}
