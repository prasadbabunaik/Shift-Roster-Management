import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { LEAVE_TYPES } from "@/lib/leave";
import { fmtDate, fmtDateTime, todayIST, ymd } from "@/lib/time";
import { Badge, Empty, Flash, PageHeader } from "@/components/ui";
import { applyLeaveAction, cancelLeaveAction } from "../../actions";

export default async function LeavePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const leaves = await prisma.leaveRequest.findMany({
    where: { employeeId: u.id },
    include: { approver: true, replacements: { select: { id: true, status: true } } },
    orderBy: { createdAt: "desc" },
  });
  const today = todayIST();
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="My leave" subtitle="Applications are forwarded automatically to your HoD (or their delegate)." />
      <form action={applyLeaveAction} className="card mb-6 grid gap-3 md:grid-cols-5">
        <div><label className="label">Leave type</label>
          <select className="input" name="leaveType">{LEAVE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><label className="label">From</label><input className="input" type="date" name="from" required min={ymd(today)} /></div>
        <div><label className="label">To</label><input className="input" type="date" name="to" required min={ymd(today)} /></div>
        <div className="md:col-span-2"><label className="label">Reason</label><input className="input" name="reason" required /></div>
        <div className="md:col-span-5 flex items-center gap-3">
          <button className="btn">Apply for leave</button>
          <span className="muted">If approved, replacements for your rostered shifts in this period are initiated automatically.</span>
        </div>
      </form>
      <div className="card">
        <div className="card-title">Application history</div>
        {leaves.length ? (
          <table className="tbl">
            <thead><tr><th>Applied</th><th>Type</th><th>Period</th><th>Reason</th><th>Status</th><th>Approver</th><th>Remarks</th><th>Replacements</th><th></th></tr></thead>
            <tbody>
              {leaves.map((l) => (
                <tr key={l.id}>
                  <td>{fmtDateTime(l.createdAt)}</td>
                  <td>{l.leaveType}</td>
                  <td>{fmtDate(l.startDate)} – {fmtDate(l.endDate)}</td>
                  <td>{l.reason}</td>
                  <td><Badge>{l.status}</Badge></td>
                  <td>{l.approver?.name ?? "—"}{l.decidedAt && <div className="text-xs text-slate-400">{fmtDateTime(l.decidedAt)}</div>}</td>
                  <td>{l.remarks ?? ""}</td>
                  <td>{l.replacements.length ? `${l.replacements.filter((r) => r.status === "APPROVED").length}/${l.replacements.length} filled` : "—"}</td>
                  <td>
                    {(l.status === "PENDING" || (l.status === "APPROVED" && l.startDate > today)) && (
                      <form action={cancelLeaveAction}><input type="hidden" name="id" value={l.id} /><button className="btn-secondary btn-sm">Cancel</button></form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No leave applications yet.</Empty>}
      </div>
    </div>
  );
}
