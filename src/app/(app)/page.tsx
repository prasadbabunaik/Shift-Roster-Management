import Link from "next/link";
import { requireUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { coverage } from "@/lib/roster";
import { addDays, dateOnly, dayRangeInterval, fmtDate, fmtDateTime, todayIST } from "@/lib/time";
import { Badge, Empty, Flash, PageHeader, Stat, categoryLabel } from "@/components/ui";

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const s = await getSettings();
  const today = todayIST();
  const now = new Date();
  const todayIv = dayRangeInterval(today, today);
  const ref = dateOnly(s.referenceStartDate);

  const [total, onLeave, unavailToday, pendingLeaves, pendingAttempts, approved, exhausted, duties, depts, mine, open] = await Promise.all([
    prisma.employee.count({ where: { active: true } }),
    prisma.leaveRequest.findMany({ where: { status: "APPROVED", startDate: { lte: today }, endDate: { gte: today } }, select: { employeeId: true } }),
    prisma.unavailability.findMany({ where: { start: { lt: todayIv.end }, end: { gt: todayIv.start } }, select: { employeeId: true } }),
    prisma.leaveRequest.count({ where: { status: "PENDING" } }),
    prisma.replacementAttempt.count({ where: { status: "PENDING" } }),
    prisma.replacementRequest.count({ where: { status: "APPROVED", createdAt: { gte: ref } } }),
    prisma.replacementRequest.findMany({
      where: { status: "EXHAUSTED", assignment: { endsAt: { gt: now } } },
      include: { assignment: { include: { shiftType: true, employee: true } } },
      orderBy: { assignment: { startsAt: "asc" } },
    }),
    prisma.shiftAssignment.findMany({
      where: { isReplacement: true, status: "ACTIVE", startsAt: { gte: dayRangeInterval(ref, ref).start }, endsAt: { lte: now } },
      select: { employee: { select: { departmentId: true } } },
    }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.shiftAssignment.findMany({
      where: { employeeId: u.id, status: "ACTIVE", endsAt: { gt: now }, startsAt: { lt: addDays(now, 7) } },
      include: { shiftType: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.replacementRequest.findMany({
      where: { status: "PENDING_APPROVAL" },
      include: { assignment: { include: { shiftType: true, employee: true } }, attempts: { where: { status: "PENDING" }, include: { candidate: true, approver: true } } },
      orderBy: { assignment: { startsAt: "asc" } },
      take: 10,
    }),
  ]);
  const away = new Set([...onLeave.map((l) => l.employeeId), ...unavailToday.map((x) => x.employeeId)]);
  const cov = await coverage(today, addDays(today, 6));
  const shortages = cov.filter((c) => c.shortWorking || c.shortInCharge);
  const deptCounts = depts.map((d) => ({ name: d.name, n: duties.filter((x) => x.employee.departmentId === d.id).length }));
  const maxDept = Math.max(1, ...deptCounts.map((d) => d.n));
  const myPending = await prisma.replacementAttempt.count({ where: { approverId: u.id, status: "PENDING" } }) +
    (await prisma.leaveRequest.count({ where: { approverId: u.id, status: "PENDING" } }));
  const ops = hasRole(u, "SHIFT_INCHARGE", "HOD");

  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Shift Management Dashboard" subtitle={`${fmtDate(today)} · Replacement history counted from ${fmtDate(ref)}`} />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total employees" value={total} />
        <Stat label="Employees available" value={total - away.size} tone="text-green-700" />
        <Stat label="On leave today" value={onLeave.length} tone="text-amber-600" />
        <Stat label="Pending approvals" value={pendingLeaves + pendingAttempts} tone="text-blue-700" href={myPending ? "/approvals" : undefined} />
        <Stat label="Replacements approved" value={approved} tone="text-purple-700" href="/replacements?status=APPROVED" />
        <Stat label="Unfilled shifts" value={exhausted.length} tone={exhausted.length ? "text-red-600" : "text-slate-800"} href="/replacements?status=EXHAUSTED" />
      </div>

      {myPending > 0 && (
        <div className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm">
          You have <b>{myPending}</b> item(s) awaiting your approval. <Link className="link" href="/approvals">Review now →</Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <div className="card-title">My upcoming shifts (7 days)</div>
          {mine.length ? (
            <table className="tbl">
              <tbody>
                {mine.map((a) => (
                  <tr key={a.id}>
                    <td>{fmtDate(a.date)}</td>
                    <td>{a.shiftType.name} ({a.shiftType.startTime}–{a.shiftType.endTime})</td>
                    <td>{categoryLabel(a.category)}</td>
                    <td>{a.isReplacement && <Badge tone="purple">Replacement</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty>No shifts in the next 7 days.</Empty>}
        </div>

        <div className="card">
          <div className="card-title">Department-wise replacement duties (completed)</div>
          <div className="space-y-2">
            {deptCounts.map((d) => (
              <div key={d.name} className="flex items-center gap-2 text-sm">
                <div className="w-28 shrink-0 truncate sm:w-44" title={d.name}>{d.name}</div>
                <div className="h-4 flex-1 rounded bg-slate-100">
                  <div className="h-4 rounded bg-brand-600" style={{ width: `${(d.n / maxDept) * 100}%` }} />
                </div>
                <div className="w-8 text-right font-medium tabular-nums">{d.n}</div>
              </div>
            ))}
          </div>
        </div>

        {ops && (
          <div className="card">
            <div className="card-title">Staffing shortages — next 7 days</div>
            {shortages.length ? (
              <table className="tbl">
                <thead><tr><th>Date</th><th>Shift</th><th>In-charge</th><th>Working</th></tr></thead>
                <tbody>
                  {shortages.slice(0, 15).map((c) => (
                    <tr key={`${c.date.toISOString()}${c.shift.id}`}>
                      <td><Link className="link" href={`/roster?view=day&date=${c.date.toISOString().slice(0, 10)}`}>{fmtDate(c.date)}</Link></td>
                      <td>{c.shift.name}</td>
                      <td className={c.shortInCharge ? "font-semibold text-red-600" : ""}>{c.inCharge}/{c.shift.requiredInCharge}</td>
                      <td className={c.shortWorking ? "font-semibold text-red-600" : ""}>{c.working}/{c.shift.requiredWorking}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty>All shifts fully staffed.</Empty>}
          </div>
        )}

        {ops && (
          <div className="card">
            <div className="card-title">Replacements in progress</div>
            {open.length ? (
              <table className="tbl">
                <thead><tr><th>Shift</th><th>Original</th><th>Proposed</th><th>With</th></tr></thead>
                <tbody>
                  {open.map((r) => (
                    <tr key={r.id}>
                      <td><Link className="link" href={`/replacements/${r.id}`}>{fmtDate(r.assignment.date)} {r.assignment.shiftType.code}</Link></td>
                      <td>{r.assignment.employee.name}</td>
                      <td>{r.attempts[0]?.candidate.name ?? "—"}</td>
                      <td>{r.attempts[0]?.approver.name ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty>No open replacement requests.</Empty>}
          </div>
        )}

        {exhausted.length > 0 && (
          <div className="card border-red-200 lg:col-span-2">
            <div className="card-title text-red-600">Unfilled shifts — no eligible replacement</div>
            <table className="tbl">
              <tbody>
                {exhausted.map((r) => (
                  <tr key={r.id}>
                    <td><Link className="link" href={`/replacements/${r.id}`}>{fmtDateTime(r.assignment.startsAt)}</Link></td>
                    <td>{r.assignment.shiftType.name}</td>
                    <td>{categoryLabel(r.category)}</td>
                    <td>{r.assignment.employee.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
