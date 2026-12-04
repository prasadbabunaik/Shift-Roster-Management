import { prisma } from "./db";
import { audit } from "./audit";
import { notify } from "./notify";
import { resolveApprover } from "./approver";
import { getSettings } from "./settings";
import { addDays, dateOnly, fmtDate, todayIST, ymd } from "./time";
import { UserError } from "./errors";
import type { Actor } from "./replacement";

const STAFF_ROLES = ["ADMIN", "HOD", "SHIFT_INCHARGE"];
const DAY = 86_400_000;

/** Inclusive number of days of [start, end] that fall inside [from, to]. */
export function overlapDays(start: Date, end: Date, from: Date, to: Date) {
  const s = Math.max(start.getTime(), from.getTime());
  const e = Math.min(end.getTime(), to.getTime());
  return e < s ? 0 : Math.round((e - s) / DAY) + 1;
}

/** Records a shift-duty posting (region + period) and sends it to the executive's HoD for approval. */
export async function createPosting(input: { actor: Actor; employeeId: string; region: string; from: string; to: string; purpose: string }) {
  const start = dateOnly(input.from);
  const end = dateOnly(input.to);
  if (end < start) throw new UserError("To date must be on or after the from date.");
  if (Math.round((end.getTime() - start.getTime()) / DAY) > 366) throw new UserError("A posting cannot be longer than one year.");
  const { shiftRegions } = await getSettings();
  const region = input.region.trim();
  if (!shiftRegions.includes(region)) throw new UserError("Choose a region from the list.");

  const self = input.employeeId === input.actor.id;
  if (!self && !input.actor.roles?.some((r) => STAFF_ROLES.includes(r)))
    throw new UserError("You can only enter shift duty for yourself.");
  const emp = await prisma.employee.findUnique({ where: { id: input.employeeId } });
  if (!emp?.active) throw new UserError("Executive not found.");

  const clash = await prisma.shiftPosting.findFirst({
    where: { employeeId: emp.id, status: { in: ["PENDING", "APPROVED"] }, startDate: { lte: end }, endDate: { gte: start } },
  });
  if (clash)
    throw new UserError(`${emp.name} already has a ${clash.status.toLowerCase()} posting at ${clash.region} (${fmtDate(clash.startDate)} – ${fmtDate(clash.endDate)}).`);

  const approverId = await resolveApprover(emp.departmentId, emp.id);
  // An entry made by the approving authority itself is approved on entry (still logged).
  const autoApprove = approverId === input.actor.id;
  const posting = await prisma.shiftPosting.create({
    data: {
      employeeId: emp.id, region, startDate: start, endDate: end, purpose: input.purpose.trim() || null, approverId,
      createdById: input.actor.id,
      ...(autoApprove ? { status: "APPROVED", decidedAt: new Date(), remarks: "Entered by approving authority" } : {}),
    },
  });
  const days = overlapDays(start, end, start, end);
  const what = `${region} shift duty, ${fmtDate(start)} – ${fmtDate(end)} (${days} day${days === 1 ? "" : "s"})`;
  await audit({
    entity: "ShiftPosting", entityId: posting.id, action: autoApprove ? "APPROVED" : "SUBMITTED", actor: input.actor,
    subjectName: emp.name, newStatus: posting.status, remarks: what, data: { region, from: ymd(start), to: ymd(end), purpose: input.purpose },
  });
  if (autoApprove) {
    await notify([emp.id], { kind: "POSTING_DECIDED", title: "Shift duty recorded", body: `${what} was recorded and approved by ${input.actor.name}.`, link: "/shift-duty" });
  } else {
    await notify([approverId], { kind: "POSTING_SUBMITTED", title: "Shift duty pending approval", body: `${emp.name}: ${what}.${self ? "" : ` Entered by ${input.actor.name}.`}`, link: "/approvals" });
    if (!self) await notify([emp.id], { kind: "POSTING_SUBMITTED", title: "Shift duty entered for you", body: `${input.actor.name} entered ${what}. It is pending HoD approval.`, link: "/shift-duty" });
  }
  return posting;
}

export async function decidePosting(input: { id: string; approve: boolean; remarks: string; actor: Actor }) {
  const p = await prisma.shiftPosting.findUnique({ where: { id: input.id }, include: { employee: true } });
  if (!p || p.status !== "PENDING") throw new UserError("Shift duty entry not found or already decided.");
  if (p.approverId !== input.actor.id && !input.actor.roles?.includes("ADMIN"))
    throw new UserError("You are not the approving authority for this entry.");
  if (!input.approve && !input.remarks.trim()) throw new UserError("Remarks are mandatory when rejecting.");
  const status = input.approve ? "APPROVED" : "REJECTED";
  const { count } = await prisma.shiftPosting.updateMany({
    where: { id: p.id, status: "PENDING" },
    data: { status, remarks: input.remarks.trim() || null, decidedAt: new Date(), approverId: input.actor.id },
  });
  if (!count) throw new UserError("Already decided.");
  await audit({ entity: "ShiftPosting", entityId: p.id, action: status, actor: input.actor, subjectName: p.employee.name, previousStatus: "PENDING", newStatus: status, remarks: input.remarks });
  await notify([p.employeeId, p.createdById], {
    kind: "POSTING_DECIDED",
    title: `Shift duty ${status.toLowerCase()}`,
    body: `${p.employee.name}: ${p.region} shift duty ${fmtDate(p.startDate)} – ${fmtDate(p.endDate)} was ${status.toLowerCase()} by ${input.actor.name}.${input.remarks ? ` Remarks: ${input.remarks}` : ""}`,
    link: "/shift-duty",
  });
}

/** The executive, whoever entered it, or an admin may cancel a pending entry or an approved one that has not started. */
export async function cancelPosting(id: string, actor: Actor) {
  const p = await prisma.shiftPosting.findUnique({ where: { id }, include: { employee: true } });
  if (!p || (p.employeeId !== actor.id && p.createdById !== actor.id && !actor.roles?.includes("ADMIN"))) throw new UserError("Shift duty entry not found.");
  if (p.status !== "PENDING" && !(p.status === "APPROVED" && p.startDate > todayIST()))
    throw new UserError("Only pending entries or approved postings that have not started can be cancelled.");
  await prisma.shiftPosting.update({ where: { id }, data: { status: "CANCELLED" } });
  await audit({ entity: "ShiftPosting", entityId: id, action: "CANCELLED", actor, subjectName: p.employee.name, previousStatus: p.status, newStatus: "CANCELLED" });
  await notify([p.approverId, p.employeeId].filter((x) => x !== actor.id), {
    kind: "POSTING_DECIDED", title: "Shift duty cancelled",
    body: `${actor.name} cancelled ${p.employee.name}'s ${p.region} shift duty (${fmtDate(p.startDate)} – ${fmtDate(p.endDate)}).`, link: "/shift-duty",
  });
}

export type ShiftDayRow = {
  id: string; empCode: string; name: string; designation: string; department: string;
  regionDays: Record<string, number>; postingDays: number; pendingDays: number;
  rostered: Record<string, number>; rosteredDays: number; totalDays: number;
};

/**
 * Days in shift per executive for a period: approved region postings plus shifts rostered in this app.
 * `totalDays` counts distinct calendar days, so a rostered shift during a posting is not counted twice.
 */
export async function shiftDaySummary(p: { from: Date; to: Date; dept?: string; employeeId?: string }) {
  const where = { ...(p.dept ? { departmentId: p.dept } : {}), ...(p.employeeId ? { id: p.employeeId } : {}) };
  const [emps, postings, shifts] = await Promise.all([
    prisma.employee.findMany({ where: { active: true, ...where }, include: { department: true }, orderBy: { name: "asc" } }),
    prisma.shiftPosting.findMany({
      where: { status: { in: ["APPROVED", "PENDING"] }, startDate: { lte: p.to }, endDate: { gte: p.from }, employee: where },
    }),
    prisma.shiftAssignment.findMany({
      where: { status: "ACTIVE", date: { gte: p.from, lte: p.to }, employee: where },
      select: { employeeId: true, date: true, shiftType: { select: { code: true } } },
    }),
  ]);
  const rows: ShiftDayRow[] = emps.map((e) => ({
    id: e.id, empCode: e.empCode, name: e.name, designation: e.designation, department: e.department.name,
    regionDays: {}, postingDays: 0, pendingDays: 0, rostered: {}, rosteredDays: 0, totalDays: 0,
  }));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const dates = new Map<string, Set<string>>();
  const mark = (id: string, d: Date) => (dates.get(id) ?? dates.set(id, new Set()).get(id)!).add(ymd(d));

  for (const x of postings) {
    const r = byId.get(x.employeeId);
    if (!r) continue;
    const n = overlapDays(x.startDate, x.endDate, p.from, p.to);
    if (x.status === "PENDING") { r.pendingDays += n; continue; }
    r.postingDays += n;
    r.regionDays[x.region] = (r.regionDays[x.region] ?? 0) + n;
    const s = new Date(Math.max(x.startDate.getTime(), p.from.getTime()));
    for (let i = 0; i < n; i++) mark(r.id, addDays(s, i));
  }
  const shiftDates = new Map<string, Set<string>>();
  for (const a of shifts) {
    const r = byId.get(a.employeeId);
    if (!r) continue;
    r.rostered[a.shiftType.code] = (r.rostered[a.shiftType.code] ?? 0) + 1;
    (shiftDates.get(r.id) ?? shiftDates.set(r.id, new Set()).get(r.id)!).add(ymd(a.date));
    mark(r.id, a.date);
  }
  for (const r of rows) {
    r.rosteredDays = shiftDates.get(r.id)?.size ?? 0;
    r.totalDays = dates.get(r.id)?.size ?? 0;
  }
  return rows;
}

/** First and last day of the calendar month containing `d` (IST dates). */
export function monthRange(d = todayIST()) {
  const from = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const to = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  return { from, to };
}
