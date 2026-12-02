import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fmtDate, fmtDateTime } from "@/lib/time";
import { Empty, Flash, PageHeader, categoryLabel } from "@/components/ui";
import { approveAttemptAction, approveLeaveAction, rejectAttemptAction, rejectLeaveAction } from "../../actions";

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const mineOnly = !u.roles.includes("ADMIN") || sp.all !== "1";
  const [leaves, attempts] = await Promise.all([
    prisma.leaveRequest.findMany({
      where: { status: "PENDING", ...(mineOnly ? { approverId: u.id } : {}) },
      include: { employee: { include: { department: true } }, approver: true },
      orderBy: { startDate: "asc" },
    }),
    prisma.replacementAttempt.findMany({
      where: { status: "PENDING", ...(mineOnly ? { approverId: u.id } : {}) },
      include: { candidate: { include: { department: true } }, approver: true, request: { include: { assignment: { include: { shiftType: true, employee: true } } } } },
      orderBy: { request: { assignment: { startsAt: "asc" } } },
    }),
  ]);
  const shiftsAffected = await Promise.all(
    leaves.map((l) => prisma.shiftAssignment.count({ where: { employeeId: l.employeeId, status: "ACTIVE", date: { gte: l.startDate, lte: l.endDate } } })),
  );
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Pending approvals" subtitle={mineOnly ? "Items awaiting your decision (as HoD or delegate)." : "All pending items (administrator view)."}
        actions={u.roles.includes("ADMIN") ? <Link className="btn-secondary" href={mineOnly ? "/approvals?all=1" : "/approvals"}>{mineOnly ? "Show all" : "Only mine"}</Link> : undefined} />

      <div className="card mb-6">
        <div className="card-title">Shift replacement proposals ({attempts.length})</div>
        {attempts.length ? (
          <div className="divide-y divide-slate-100">
            {attempts.map((t) => {
              const a = t.request.assignment;
              return (
                <form key={t.id} className="grid gap-2 py-3 md:grid-cols-12 md:items-center">
                  <input type="hidden" name="id" value={t.id} />
                  <div className="text-sm md:col-span-5">
                    <Link className="link font-medium" href={`/replacements/${t.requestId}`}>{a.shiftType.name} shift · {fmtDate(a.date)}</Link>
                    <div className="text-slate-600">{categoryLabel(a.category)} · replacing {a.employee.name}</div>
                    <div>Proposed: <b>{t.candidate.name}</b> ({t.candidate.department.code}) · iteration {t.iteration}</div>
                    <div className="text-xs text-slate-400">Proposed {fmtDateTime(t.createdAt)}{!mineOnly ? ` · approver ${t.approver.name}` : ""}</div>
                  </div>
                  <input className="input md:col-span-4" name="remarks" placeholder="Remarks (mandatory to reject)" />
                  <div className="flex gap-2 md:col-span-3">
                    <button className="btn" formAction={approveAttemptAction}>Approve</button>
                    <button className="btn-danger" formAction={rejectAttemptAction}>Reject</button>
                  </div>
                </form>
              );
            })}
          </div>
        ) : <Empty>No pending replacement approvals.</Empty>}
      </div>

      <div className="card">
        <div className="card-title">Leave applications ({leaves.length})</div>
        {leaves.length ? (
          <div className="divide-y divide-slate-100">
            {leaves.map((l, i) => (
              <form key={l.id} className="grid gap-2 py-3 md:grid-cols-12 md:items-center">
                <input type="hidden" name="id" value={l.id} />
                <div className="text-sm md:col-span-5">
                  <div className="font-medium">{l.employee.name} <span className="text-slate-400">({l.employee.department.code})</span></div>
                  <div>{l.leaveType}: {fmtDate(l.startDate)} – {fmtDate(l.endDate)}</div>
                  <div className="text-slate-600">{l.reason}</div>
                  {shiftsAffected[i] > 0 && <div className="text-xs font-medium text-amber-700">{shiftsAffected[i]} rostered shift(s) affected — replacement will start automatically on approval.</div>}
                </div>
                <input className="input md:col-span-4" name="remarks" placeholder="Remarks (mandatory to reject)" />
                <div className="flex gap-2 md:col-span-3">
                  <button className="btn" formAction={approveLeaveAction}>Approve</button>
                  <button className="btn-danger" formAction={rejectLeaveAction}>Reject</button>
                </div>
              </form>
            ))}
          </div>
        ) : <Empty>No pending leave applications.</Empty>}
      </div>
    </div>
  );
}
