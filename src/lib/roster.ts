import type { ShiftCategory } from "@prisma/client";
import { prisma } from "./db";
import { audit } from "./audit";
import { notify, usersWithRole } from "./notify";
import { getSettings } from "./settings";
import { conflictsFor } from "./availability";
import { addDays, dateOnly, fmtDate, shiftInterval, todayIST } from "./time";
import { UserError } from "./errors";
import type { Actor } from "./replacement";

export async function addAssignment(input: {
  date: string;
  shiftTypeId: string;
  employeeId: string;
  category: ShiftCategory;
  overrideReason?: string;
  actor: Actor;
}) {
  const shift = await prisma.shiftType.findUnique({ where: { id: input.shiftTypeId } });
  const emp = await prisma.employee.findUnique({ where: { id: input.employeeId } });
  if (!shift || !emp) throw new UserError("Shift or employee not found.");
  const date = dateOnly(input.date);
  const { startsAt, endsAt } = shiftInterval(date, shift.startTime, shift.endTime);
  const settings = await getSettings();
  const problems = await conflictsFor(emp.id, { date, startsAt, endsAt, category: input.category }, settings);
  if (input.category === "IN_CHARGE" && !emp.eligibleInCharge) problems.push("Not eligible for Shift In-charge duty");
  if (input.category === "WORKING" && !emp.eligibleWorking) problems.push("Not eligible for working-level shift duty");
  if (!emp.active) problems.push("Employee is inactive");
  const override = input.overrideReason?.trim();
  if (problems.some((p) => p.startsWith("Overlaps"))) throw new UserError(`Cannot assign: ${problems.join("; ")}. Overlapping shifts are never allowed.`);
  if (problems.length && !override) throw new UserError(`Conflicts: ${problems.join("; ")}. Provide an override justification to proceed.`);

  const a = await prisma.shiftAssignment.create({
    data: {
      date,
      shiftTypeId: shift.id,
      employeeId: emp.id,
      category: input.category,
      startsAt,
      endsAt,
      overrideReason: problems.length ? override : null,
      createdById: input.actor.id,
    },
  });
  await audit({
    entity: "ShiftAssignment",
    entityId: a.id,
    action: problems.length ? "ASSIGNED_WITH_OVERRIDE" : "ASSIGNED",
    actor: input.actor,
    subjectName: emp.name,
    newStatus: "ACTIVE",
    remarks: problems.length ? `Override: ${override}. Conflicts: ${problems.join("; ")}` : null,
    data: { date: input.date, shift: shift.code, category: input.category },
  });
  await notify([emp.id], {
    kind: "ROSTER_CHANGED",
    title: "Shift assigned",
    body: `You are rostered for ${shift.name} shift (${shift.startTime}–${shift.endTime}) on ${fmtDate(date)} as ${input.category === "IN_CHARGE" ? "Shift In-charge" : "working level"}.`,
    link: "/roster?view=week&mine=1",
  });
  return a.id;
}

export async function cancelAssignment(id: string, reason: string, actor: Actor) {
  if (!reason.trim()) throw new UserError("Justification is mandatory for manual roster changes.");
  const a = await prisma.shiftAssignment.findUnique({ where: { id }, include: { shiftType: true, employee: true } });
  if (!a || a.status !== "ACTIVE") throw new UserError("Assignment not found or not active.");
  await prisma.$transaction([
    prisma.shiftAssignment.update({ where: { id }, data: { status: "CANCELLED", overrideReason: reason.trim() } }),
    prisma.replacementAttempt.updateMany({
      where: { request: { assignmentId: id, status: "PENDING_APPROVAL" }, status: "PENDING" },
      data: { status: "WITHDRAWN", remarks: "Shift assignment cancelled", decidedAt: new Date() },
    }),
    prisma.replacementRequest.updateMany({ where: { assignmentId: id, status: "PENDING_APPROVAL" }, data: { status: "CANCELLED", closedAt: new Date() } }),
  ]);
  await audit({ entity: "ShiftAssignment", entityId: id, action: "MANUAL_CANCEL", actor, subjectName: a.employee.name, previousStatus: "ACTIVE", newStatus: "CANCELLED", remarks: reason });
  await notify([a.employeeId, ...(await usersWithRole("SHIFT_INCHARGE"))], {
    kind: "ROSTER_CHANGED",
    title: "Shift assignment removed",
    body: `${a.employee.name}'s ${a.shiftType.name} shift on ${fmtDate(a.date)} was removed. Justification: ${reason}`,
    link: `/roster?view=day&date=${a.date.toISOString().slice(0, 10)}`,
  });
}

/** Authorised manual override: directly reassigns a shift, bypassing the replacement workflow. */
export async function overrideReassign(id: string, newEmployeeId: string, reason: string, actor: Actor) {
  if (!reason.trim()) throw new UserError("Justification is mandatory for manual overrides.");
  const a = await prisma.shiftAssignment.findUnique({ where: { id }, include: { shiftType: true, employee: true } });
  if (!a || a.status !== "ACTIVE") throw new UserError("Assignment not found or not active.");
  if (a.employeeId === newEmployeeId) throw new UserError("Choose a different employee.");
  await cancelAssignment(id, `Manual override: ${reason}`, actor);
  const newId = await addAssignment({
    date: a.date.toISOString().slice(0, 10),
    shiftTypeId: a.shiftTypeId,
    employeeId: newEmployeeId,
    category: a.category,
    overrideReason: reason,
    actor,
  }).catch(async (e) => {
    // restore original if the new assignment is not possible
    await prisma.shiftAssignment.update({ where: { id }, data: { status: "ACTIVE" } });
    await audit({ entity: "ShiftAssignment", entityId: id, action: "OVERRIDE_ROLLED_BACK", actor, previousStatus: "CANCELLED", newStatus: "ACTIVE", remarks: String(e.message) });
    throw e;
  });
  await prisma.shiftAssignment.update({ where: { id: newId }, data: { originalEmployeeId: a.employeeId } });
  return newId;
}

/** Copies all active assignments of a 7-day block onto another 7-day block, skipping conflicts. */
export async function copyWeek(fromMonday: string, toMonday: string, actor: Actor) {
  const from = dateOnly(fromMonday);
  const to = dateOnly(toMonday);
  const delta = Math.round((to.getTime() - from.getTime()) / 86_400_000);
  if (delta === 0) throw new UserError("Source and target weeks are the same.");
  const src = await prisma.shiftAssignment.findMany({
    where: { date: { gte: from, lte: addDays(from, 6) }, status: { in: ["ACTIVE", "REPLACED"] }, isReplacement: false },
    include: { shiftType: true },
  });
  let created = 0;
  const skipped: string[] = [];
  const settings = await getSettings();
  for (const s of src) {
    const date = addDays(s.date, delta);
    const iv = shiftInterval(date, s.shiftType.startTime, s.shiftType.endTime);
    const problems = await conflictsFor(s.employeeId, { date, ...iv, category: s.category }, settings);
    if (problems.length) {
      skipped.push(`${fmtDate(date)} ${s.shiftType.code}: ${problems[0]}`);
      continue;
    }
    await prisma.shiftAssignment.create({
      data: { date, shiftTypeId: s.shiftTypeId, employeeId: s.employeeId, category: s.category, ...iv, createdById: actor.id },
    });
    created++;
  }
  await audit({ entity: "Roster", entityId: toMonday, action: "COPY_WEEK", actor, remarks: `Copied ${created} assignment(s) from week of ${fromMonday}; skipped ${skipped.length}.`, data: { skipped } });
  return { created, skipped };
}

/** Required vs. assigned staffing for each shift/day in a range. */
export async function coverage(from: Date, to: Date) {
  const [types, assignments] = await Promise.all([
    prisma.shiftType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.shiftAssignment.findMany({ where: { date: { gte: from, lte: to }, status: "ACTIVE" }, select: { date: true, shiftTypeId: true, category: true } }),
  ]);
  const out: { date: Date; shift: (typeof types)[number]; working: number; inCharge: number; shortWorking: number; shortInCharge: number }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    for (const t of types) {
      const here = assignments.filter((a) => a.date.getTime() === d.getTime() && a.shiftTypeId === t.id);
      const working = here.filter((a) => a.category === "WORKING").length;
      const inCharge = here.filter((a) => a.category === "IN_CHARGE").length;
      out.push({ date: d, shift: t, working, inCharge, shortWorking: Math.max(0, t.requiredWorking - working), shortInCharge: Math.max(0, t.requiredInCharge - inCharge) });
    }
  }
  return out;
}

/**
 * Re-applies a shift type's (changed) timings to its rostered assignments from today onward,
 * so overlap / rest-period checks use the new hours. Completed history is left untouched.
 * Returns how many were re-timed and which employees now have overlapping shifts.
 */
export async function retimeShiftType(shiftTypeId: string, actor: Actor) {
  const st = await prisma.shiftType.findUniqueOrThrow({ where: { id: shiftTypeId } });
  const today = todayIST();
  const rows = await prisma.shiftAssignment.findMany({ where: { shiftTypeId, date: { gte: today }, status: { in: ["ACTIVE", "REPLACED"] } } });
  let changed = 0;
  for (const a of rows) {
    const iv = shiftInterval(a.date, st.startTime, st.endTime);
    if (iv.startsAt.getTime() === a.startsAt.getTime() && iv.endsAt.getTime() === a.endsAt.getTime()) continue;
    await prisma.shiftAssignment.update({ where: { id: a.id }, data: iv });
    changed++;
  }
  // Detect overlaps created by the new timings (never silently accepted).
  const clashes = await prisma.$queryRaw<{ name: string; date: Date }[]>`
    SELECT DISTINCT e.name, a.date FROM "ShiftAssignment" a
    JOIN "ShiftAssignment" b ON a."employeeId" = b."employeeId" AND a.id < b.id
      AND a.status = 'ACTIVE' AND b.status = 'ACTIVE' AND a."startsAt" < b."endsAt" AND b."startsAt" < a."endsAt"
    JOIN "Employee" e ON e.id = a."employeeId"
    WHERE (a."shiftTypeId" = ${shiftTypeId} OR b."shiftTypeId" = ${shiftTypeId}) AND a.date >= ${today}
    ORDER BY a.date LIMIT 20`;
  await audit({
    entity: "ShiftType",
    entityId: shiftTypeId,
    action: "RETIMED",
    actor,
    remarks: `${st.name} now ${st.startTime}–${st.endTime}; ${changed} upcoming assignment(s) re-timed.${clashes.length ? ` Overlaps created: ${clashes.map((c) => `${c.name} ${fmtDate(c.date)}`).join(", ")}` : ""}`,
  });
  return { changed, clashes };
}
