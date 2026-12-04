import { prisma } from "./db";
import { getSettings } from "./settings";
import { shiftDaySummary } from "./posting";
import { coverage } from "./roster";
import { addDays, dateOnly, dayRangeInterval, fmtDate, fmtDateTime, todayIST, ymd } from "./time";

export type Report = { title: string; subtitle: string; columns: string[]; rows: (string | number)[][] };
type Params = { from: Date; to: Date; dept?: string };

export const REPORTS: Record<string, { label: string; description: string; run: (p: Params) => Promise<Report> }> = {
  "duty-ledger": { label: "Employee-wise replacement duty ledger", description: "Fairness ledger used by the priority algorithm: duties since the reference date per eligible employee.", run: dutyLedger },
  "replacement-history": { label: "Replacement history", description: "Every replacement duty with original and replacing employee.", run: replacementHistory },
  "dept-distribution": { label: "Department-wise duty distribution", description: "Completed replacement duties per department and per eligible employee.", run: deptDistribution },
  "leave-history": { label: "Leave history", description: "Leave applications in the period with decisions.", run: leaveHistory },
  turnaround: { label: "Approval turnaround time", description: "Time taken to decide leave and replacement approvals.", run: turnaround },
  rejections: { label: "Rejection history", description: "Rejected replacement proposals with remarks.", run: rejections },
  coverage: { label: "Shift coverage statistics", description: "Required vs. rostered staff per shift per day.", run: coverageReport },
  "shift-days": { label: "Days in shift per executive", description: "Approved region shift-duty days plus shifts rostered in this app, per executive.", run: shiftDays },
  roster: { label: "Shift roster", description: "All assignments (original and revised) in the period.", run: rosterReport },
};

export function defaultRange() {
  const t = todayIST();
  return { from: addDays(t, -30), to: addDays(t, 30) };
}

const deptFilter = (dept?: string) => (dept ? { departmentId: dept } : {});
const sub = (p: Params) => `${fmtDate(p.from)} – ${fmtDate(p.to)}`;

async function dutyLedger(p: Params): Promise<Report> {
  const s = await getSettings();
  const ref = dateOnly(s.referenceStartDate);
  const now = new Date();
  const emps = await prisma.employee.findMany({
    where: { active: true, OR: [{ eligibleWorking: true }, { eligibleInCharge: true }], ...deptFilter(p.dept) },
    include: { department: true, assignments: { where: { isReplacement: true, status: "ACTIVE", startsAt: { gte: dayRangeInterval(ref, ref).start } }, select: { endsAt: true } } },
  });
  const rows = emps
    .map((e) => {
      const done = e.assignments.filter((a) => a.endsAt <= now);
      const last = done.reduce<Date | null>((m, a) => (!m || a.endsAt > m ? a.endsAt : m), null);
      return { e, done: done.length, upcoming: e.assignments.length - done.length, last };
    })
    .sort((a, b) => a.done - b.done || (a.last?.getTime() ?? 0) - (b.last?.getTime() ?? 0) || a.e.empCode.localeCompare(b.e.empCode))
    .map((x, i) => [i + 1, x.e.empCode, x.e.name, x.e.department.name, [x.e.eligibleInCharge && "In-charge", x.e.eligibleWorking && "Working"].filter(Boolean).join(", "), x.done, x.upcoming, x.last ? fmtDateTime(x.last) : "Never"]);
  return { title: "Replacement duty ledger", subtitle: `Completed duties since reference date ${fmtDate(ref)} · ordered by default priority`, columns: ["Order", "Code", "Employee", "Department", "Eligibility", "Completed", "Upcoming approved", "Last duty"], rows };
}

async function replacementHistory(p: Params): Promise<Report> {
  const rows = await prisma.shiftAssignment.findMany({
    where: { isReplacement: true, status: { in: ["ACTIVE", "CANCELLED"] }, date: { gte: p.from, lte: p.to }, ...(p.dept ? { employee: { departmentId: p.dept } } : {}) },
    include: { shiftType: true, employee: { include: { department: true } }, originalEmployee: true },
    orderBy: { startsAt: "asc" },
  });
  const now = new Date();
  return {
    title: "Replacement history", subtitle: sub(p),
    columns: ["Date", "Shift", "Category", "Replacing employee", "Department", "Original employee", "Status"],
    rows: rows.map((a) => [ymd(a.date), a.shiftType.name, a.category === "IN_CHARGE" ? "In-charge" : "Working", a.employee.name, a.employee.department.name, a.originalEmployee?.name ?? "", a.status === "CANCELLED" ? "Cancelled" : a.endsAt <= now ? "Completed" : "Scheduled"]),
  };
}

async function deptDistribution(p: Params): Promise<Report> {
  const [depts, duties] = await Promise.all([
    prisma.department.findMany({ include: { employees: { where: { active: true, OR: [{ eligibleWorking: true }, { eligibleInCharge: true }] }, select: { id: true } } }, orderBy: { name: "asc" } }),
    prisma.shiftAssignment.findMany({ where: { isReplacement: true, status: "ACTIVE", date: { gte: p.from, lte: p.to }, endsAt: { lte: new Date() } }, select: { employee: { select: { departmentId: true } } } }),
  ]);
  const total = duties.length || 1;
  return {
    title: "Department-wise replacement duty distribution", subtitle: `${sub(p)} · completed duties`,
    columns: ["Department", "Eligible employees", "Duties", "Share %", "Duties per eligible employee"],
    rows: depts.map((d) => {
      const n = duties.filter((x) => x.employee.departmentId === d.id).length;
      return [d.name, d.employees.length, n, Math.round((n / total) * 1000) / 10, d.employees.length ? Math.round((n / d.employees.length) * 100) / 100 : 0];
    }),
  };
}

async function leaveHistory(p: Params): Promise<Report> {
  const rows = await prisma.leaveRequest.findMany({
    where: { startDate: { lte: p.to }, endDate: { gte: p.from }, ...(p.dept ? { employee: { departmentId: p.dept } } : {}) },
    include: { employee: { include: { department: true } }, approver: true },
    orderBy: { startDate: "asc" },
  });
  return {
    title: "Leave history", subtitle: sub(p),
    columns: ["Employee", "Department", "Type", "From", "To", "Days", "Status", "Approver", "Applied", "Decided", "Remarks"],
    rows: rows.map((l) => [l.employee.name, l.employee.department.name, l.leaveType, ymd(l.startDate), ymd(l.endDate), Math.round((l.endDate.getTime() - l.startDate.getTime()) / 86_400_000) + 1, l.status, l.approver?.name ?? "", fmtDateTime(l.createdAt), fmtDateTime(l.decidedAt), l.remarks ?? ""]),
  };
}

async function turnaround(p: Params): Promise<Report> {
  const range = dayRangeInterval(p.from, p.to);
  const [leaves, attempts] = await Promise.all([
    prisma.leaveRequest.findMany({ where: { decidedAt: { gte: range.start, lt: range.end } }, include: { approver: true, employee: true } }),
    prisma.replacementAttempt.findMany({ where: { decidedAt: { gte: range.start, lt: range.end }, status: { in: ["APPROVED", "REJECTED"] } }, include: { approver: true, candidate: true } }),
  ]);
  const h = (a: Date, b: Date | null) => (b ? Math.round(((b.getTime() - a.getTime()) / 3_600_000) * 10) / 10 : 0);
  const rows: (string | number)[][] = [
    ...leaves.map((l) => ["Leave", l.employee.name, l.approver?.name ?? "", l.status, fmtDateTime(l.createdAt), fmtDateTime(l.decidedAt), h(l.createdAt, l.decidedAt)]),
    ...attempts.map((t) => ["Replacement", t.candidate.name, t.approver.name, t.status, fmtDateTime(t.createdAt), fmtDateTime(t.decidedAt), h(t.createdAt, t.decidedAt)]),
  ];
  const avg = rows.length ? Math.round((rows.reduce((s, r) => s + (r[6] as number), 0) / rows.length) * 10) / 10 : 0;
  return { title: "Approval turnaround time", subtitle: `${sub(p)} · ${rows.length} decisions · average ${avg} h`, columns: ["Type", "Employee", "Approver", "Decision", "Submitted", "Decided", "Hours"], rows };
}

async function rejections(p: Params): Promise<Report> {
  const range = dayRangeInterval(p.from, p.to);
  const rows = await prisma.replacementAttempt.findMany({
    where: { status: { in: ["REJECTED", "WITHDRAWN"] }, decidedAt: { gte: range.start, lt: range.end } },
    include: { candidate: { include: { department: true } }, approver: true, request: { include: { assignment: { include: { shiftType: true, employee: true } } } } },
    orderBy: { decidedAt: "asc" },
  });
  return {
    title: "Rejection history", subtitle: sub(p),
    columns: ["Shift date", "Shift", "Original employee", "Proposed", "Department", "Iteration", "Outcome", "By", "Remarks", "Decided"],
    rows: rows.map((t) => [ymd(t.request.assignment.date), t.request.assignment.shiftType.name, t.request.assignment.employee.name, t.candidate.name, t.candidate.department.name, t.iteration, t.status, t.approver.name, t.remarks ?? "", fmtDateTime(t.decidedAt)]),
  };
}

async function coverageReport(p: Params): Promise<Report> {
  const c = await coverage(p.from, p.to);
  const short = c.filter((x) => x.shortInCharge || x.shortWorking).length;
  return {
    title: "Shift coverage statistics", subtitle: `${sub(p)} · ${c.length} shift-days · ${short} with shortage (${c.length ? Math.round((1 - short / c.length) * 1000) / 10 : 100}% fully staffed)`,
    columns: ["Date", "Shift", "In-charge (actual/req)", "Working (actual/req)", "Shortfall"],
    rows: c.map((x) => [ymd(x.date), x.shift.name, `${x.inCharge}/${x.shift.requiredInCharge}`, `${x.working}/${x.shift.requiredWorking}`, x.shortInCharge + x.shortWorking]),
  };
}

async function rosterReport(p: Params): Promise<Report> {
  const rows = await prisma.shiftAssignment.findMany({
    where: { date: { gte: p.from, lte: p.to }, status: { in: ["ACTIVE", "REPLACED"] }, ...(p.dept ? { employee: { departmentId: p.dept } } : {}) },
    include: { shiftType: true, employee: { include: { department: true } }, originalEmployee: true },
    orderBy: [{ startsAt: "asc" }, { category: "desc" }],
  });
  return {
    title: "Shift roster", subtitle: sub(p),
    columns: ["Date", "Shift", "Timing", "Category", "Employee", "Code", "Department", "Status", "Note"],
    rows: rows.map((a) => [ymd(a.date), a.shiftType.name, `${a.shiftType.startTime}-${a.shiftType.endTime}`, a.category === "IN_CHARGE" ? "In-charge" : "Working", a.employee.name, a.employee.empCode, a.employee.department.code, a.status === "REPLACED" ? "Original (replaced)" : a.isReplacement ? "Revised" : "Active", a.isReplacement ? `Replacing ${a.originalEmployee?.name ?? ""}` : a.overrideReason ? `Override: ${a.overrideReason}` : ""]),
  };
}

async function shiftDays(p: Params): Promise<Report> {
  const [rows, types, s] = await Promise.all([
    shiftDaySummary({ from: p.from, to: p.to, dept: p.dept }),
    prisma.shiftType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getSettings(),
  ]);
  const regions = [...new Set([...s.shiftRegions, ...rows.flatMap((r) => Object.keys(r.regionDays))])];
  const shown = rows.filter((r) => r.totalDays || r.pendingDays).sort((a, b) => b.totalDays - a.totalDays || a.name.localeCompare(b.name));
  return {
    title: "Days in shift per executive",
    subtitle: `${sub(p)} · region columns = approved shift-duty days; shift codes = rostered shifts; total counts each day once`,
    columns: ["Code", "Executive", "Designation", "Department", ...regions, ...types.map((t) => t.code), "Total days", "Pending days"],
    rows: shown.map((r) => [r.empCode, r.name, r.designation, r.department, ...regions.map((g) => r.regionDays[g] ?? 0), ...types.map((t) => r.rostered[t.code] ?? 0), r.totalDays, r.pendingDays]),
  };
}
