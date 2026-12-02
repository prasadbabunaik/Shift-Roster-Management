import { notFound } from "next/navigation";
import { requireUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PRIORITY_RULES, type PriorityRule } from "@/lib/settings";
import { fmtDate, fmtDateTime } from "@/lib/time";
import { Badge, Empty, Flash, PageHeader, categoryLabel } from "@/components/ui";
import { approveAttemptAction, cancelReplacementAction, rejectAttemptAction, retryReplacementAction } from "../../../actions";

type Snapshot = {
  rules?: PriorityRule[];
  generatedAt?: string;
  ranked?: { rank: number; id: string; empCode: string; name: string; department: string; dutyCount: number; lastDutyAt: string | null }[];
  unavailable?: { id: string; empCode: string; name: string; department: string; reasons: string[] }[];
};

export default async function ReplacementDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const u = await requireUser();
  const r = await prisma.replacementRequest.findUnique({
    where: { id },
    include: {
      assignment: { include: { shiftType: true, employee: { include: { department: true } } } },
      requestedBy: true,
      leaveRequest: true,
      resultAssignment: { include: { employee: true } },
      attempts: { include: { candidate: { include: { department: true } }, approver: true }, orderBy: { iteration: "asc" } },
    },
  });
  if (!r) notFound();
  const involved = r.requestedById === u.id || r.assignment.employeeId === u.id || r.attempts.some((a) => a.candidateId === u.id || a.approverId === u.id);
  if (!involved && !hasRole(u, "HOD", "SHIFT_INCHARGE")) notFound();
  const logs = await prisma.auditLog.findMany({ where: { entityId: { in: [r.id, r.assignmentId] } }, orderBy: { createdAt: "asc" } });
  const pending = r.attempts.find((a) => a.status === "PENDING");
  const canDecide = pending && (pending.approverId === u.id || u.roles.includes("ADMIN"));
  const latest = [...r.attempts].reverse().find((t) => (t.rankingSnapshot as Snapshot).generatedAt);
  const exhaustedLog = r.status === "EXHAUSTED" ? [...logs].reverse().find((l) => l.action === "EXHAUSTED" && l.data) : undefined;
  const snap = ((exhaustedLog?.data ?? latest?.rankingSnapshot) ?? {}) as Snapshot;
  const snapLabel = exhaustedLog ? "final search (no one available)" : `iteration ${latest?.iteration}`;
  const a = r.assignment;

  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title={`Replacement · ${a.shiftType.name} shift, ${fmtDate(a.date)}`} subtitle={`${a.shiftType.startTime}–${a.shiftType.endTime} IST · ${categoryLabel(r.category)} · Original: ${a.employee.name} (${a.employee.department.code})`}
        actions={<Badge>{r.status}</Badge>} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="card-title">Approval iterations</div>
          <table className="tbl">
            <thead><tr><th>#</th><th>Proposed employee</th><th>Approving authority</th><th>Status</th><th>Remarks</th><th>Proposed / decided</th></tr></thead>
            <tbody>
              {r.attempts.map((t) => (
                <tr key={t.id}>
                  <td>{t.iteration}</td>
                  <td>{t.candidate.name} <span className="text-xs text-slate-400">{t.candidate.department.code}</span></td>
                  <td>{t.approver.name}{t.escalatedAt && <div className="text-xs text-amber-700">escalated {fmtDateTime(t.escalatedAt)}</div>}</td>
                  <td><Badge>{t.status}</Badge></td>
                  <td>{t.remarks}</td>
                  <td className="text-xs">{fmtDateTime(t.createdAt)}<br />{fmtDateTime(t.decidedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!r.attempts.length && <Empty>No candidate has been proposed.</Empty>}

          {canDecide && pending && (
            <form className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3">
              <input type="hidden" name="id" value={pending.id} />
              <div className="mb-2 text-sm">
                Approve <b>{pending.candidate.name}</b> to perform this shift in place of <b>{a.employee.name}</b>?
              </div>
              <textarea className="input mb-2" name="remarks" placeholder="Remarks (mandatory for rejection)" rows={2} />
              <div className="flex gap-2">
                <button className="btn" formAction={approveAttemptAction}>Approve</button>
                <button className="btn-danger" formAction={rejectAttemptAction}>Reject &amp; propose next</button>
              </div>
            </form>
          )}
          {r.status === "APPROVED" && r.resultAssignment && (
            <div className="mt-4 rounded-md border border-green-300 bg-green-50 p-3 text-sm">
              Roster revised: <b>{r.resultAssignment.employee.name}</b> performs this shift.
            </div>
          )}
          {r.status === "EXHAUSTED" && (
            <div className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm">
              All eligible alternatives are exhausted. The shift is unfilled — arrange cover manually (roster override) or re-run once availability changes.
              {hasRole(u, "SHIFT_INCHARGE") && (
                <form action={retryReplacementAction} className="mt-2"><input type="hidden" name="id" value={r.id} /><button className="btn-secondary btn-sm">Re-run search</button></form>
              )}
            </div>
          )}
          {r.status === "PENDING_APPROVAL" && (r.requestedById === u.id || hasRole(u, "SHIFT_INCHARGE")) && (
            <form action={cancelReplacementAction} className="mt-3 flex gap-2">
              <input type="hidden" name="id" value={r.id} />
              <input className="input" name="remarks" placeholder="Reason for cancelling" required />
              <button className="btn-secondary">Cancel request</button>
            </form>
          )}
        </div>

        <div className="card">
          <div className="card-title">Request</div>
          <dl className="space-y-1 text-sm">
            <div><dt className="inline text-slate-500">Requested by: </dt><dd className="inline">{r.requestedBy.name}</dd></div>
            <div><dt className="inline text-slate-500">Reason: </dt><dd className="inline">{r.reason}</dd></div>
            {r.leaveRequest && <div><dt className="inline text-slate-500">Linked leave: </dt><dd className="inline">{r.leaveRequest.leaveType}, {fmtDate(r.leaveRequest.startDate)} – {fmtDate(r.leaveRequest.endDate)}</dd></div>}
            <div><dt className="inline text-slate-500">Raised: </dt><dd className="inline">{fmtDateTime(r.createdAt)}</dd></div>
            {r.closedAt && <div><dt className="inline text-slate-500">Closed: </dt><dd className="inline">{fmtDateTime(r.closedAt)}</dd></div>}
          </dl>
        </div>
      </div>

      {snap.ranked && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="card">
            <div className="card-title">Priority list — {snapLabel}</div>
            <p className="mb-2 text-xs text-slate-500">Rules: {(snap.rules ?? []).map((x) => PRIORITY_RULES[x] ?? x).join(" → ")} → employee code. Previously rejected employees excluded. Computed {snap.generatedAt ? fmtDateTime(new Date(snap.generatedAt)) : ""}.</p>
            <table className="tbl">
              <thead><tr><th>Rank</th><th>Employee</th><th>Dept</th><th className="text-center">Duties</th><th>Last duty</th></tr></thead>
              <tbody>
                {snap.ranked.map((c) => (
                  <tr key={c.id} className={!exhaustedLog && c.id === latest?.candidateId ? "bg-amber-50 font-medium" : ""}>
                    <td>{c.rank}</td><td>{c.name}</td><td>{c.department}</td><td className="text-center">{c.dutyCount}</td>
                    <td>{c.lastDutyAt ? fmtDateTime(new Date(c.lastDutyAt)) : "Never"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!snap.ranked.length && <Empty>No eligible employee was available.</Empty>}
          </div>
          <div className="card">
            <div className="card-title">Eligible but unavailable</div>
            {snap.unavailable?.length ? (
              <table className="tbl">
                <tbody>
                  {snap.unavailable.map((c) => (
                    <tr key={c.id}><td className="whitespace-nowrap">{c.name} <span className="text-xs text-slate-400">{c.department}</span></td><td className="text-xs text-slate-600">{c.reasons.join("; ")}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty>None.</Empty>}
          </div>
        </div>
      )}

      <div className="card mt-4">
        <div className="card-title">Audit trail</div>
        <table className="tbl">
          <thead><tr><th>When</th><th>Action</th><th>By</th><th>Employee</th><th>Status</th><th>Remarks</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td><td>{l.action}</td><td>{l.actorName}</td><td>{l.subjectName}</td>
                <td className="whitespace-nowrap text-xs">{l.previousStatus ?? ""}{l.previousStatus || l.newStatus ? " → " : ""}{l.newStatus ?? ""}</td><td>{l.remarks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
