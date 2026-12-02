import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fmtDateTime, WEEKDAYS } from "@/lib/time";
import { Empty, Flash, PageHeader } from "@/components/ui";
import { addUnavailabilityAction, deleteUnavailabilityAction } from "../../actions";

const TYPES = [
  ["MEETING", "Scheduled meeting"], ["TRAINING", "Training programme"], ["OFFICIAL_ASSIGNMENT", "Official assignment"],
  ["PERSONAL", "Personal commitment"], ["COMP_OFF", "Compensatory off"], ["WEEKLY_OFF", "Weekly off (ad-hoc)"], ["OTHER", "Other"],
];

export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const rows = await prisma.unavailability.findMany({
    where: { employeeId: u.id, end: { gt: new Date(Date.now() - 30 * 86_400_000) } },
    orderBy: { start: "asc" },
  });
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="My availability" subtitle="Periods you cannot be considered for shift replacement duty. Approved leave and rostered shifts are accounted for automatically." />
      <div className="card mb-4 text-sm">
        <b>Eligibility:</b> {u.eligibleInCharge ? "Shift In-charge (Category II)" : ""}{u.eligibleInCharge && u.eligibleWorking ? " and " : ""}{u.eligibleWorking ? "Working level (Category I)" : ""}{!u.eligibleInCharge && !u.eligibleWorking ? "Not in the replacement pool" : ""}
        {" · "}<b>Weekly off:</b> {u.weeklyOff == null ? "Rotational (per roster)" : WEEKDAYS[u.weeklyOff]}
      </div>
      <form action={addUnavailabilityAction} className="card mb-6 grid gap-3 md:grid-cols-5">
        <div><label className="label">Type</label><select className="input" name="type">{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label className="label">From (IST)</label><input className="input" type="datetime-local" name="start" required /></div>
        <div><label className="label">To (IST)</label><input className="input" type="datetime-local" name="end" required /></div>
        <div className="md:col-span-2"><label className="label">Note</label><input className="input" name="note" placeholder="e.g. OCC meeting at Mumbai" /></div>
        <div className="md:col-span-5"><button className="btn">Add unavailability</button></div>
      </form>
      <div className="card">
        <div className="card-title">Upcoming &amp; recent</div>
        {rows.length ? (
          <table className="tbl">
            <thead><tr><th>Type</th><th>From</th><th>To</th><th>Note</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{TYPES.find(([v]) => v === r.type)?.[1]}</td>
                  <td>{fmtDateTime(r.start)}</td>
                  <td>{fmtDateTime(r.end)}</td>
                  <td>{r.note}</td>
                  <td><form action={deleteUnavailabilityAction}><input type="hidden" name="id" value={r.id} /><button className="btn-secondary btn-sm">Remove</button></form></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No unavailability recorded.</Empty>}
      </div>
    </div>
  );
}
