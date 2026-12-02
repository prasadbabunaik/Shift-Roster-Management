import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fmtDate, todayIST, ymd } from "@/lib/time";
import { Badge, Empty, Flash, PageHeader } from "@/components/ui";
import { deleteDelegationAction, saveDelegationAction } from "../../../actions";

export default async function DelegationsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser("ADMIN", "HOD");
  const isAdmin = u.roles.includes("ADMIN");
  const [depts, emps, rows] = await Promise.all([
    prisma.department.findMany({ where: isAdmin ? {} : { hodId: u.id }, orderBy: { name: "asc" } }),
    prisma.employee.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.hodDelegation.findMany({ where: isAdmin ? {} : { department: { hodId: u.id } }, include: { department: true, delegate: true }, orderBy: { startDate: "desc" } }),
  ]);
  const today = todayIST();
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="HoD delegation" subtitle="During the delegation period, new approvals for the department are routed to the delegate. Escalations also go to an active delegate first." />
      <form action={saveDelegationAction} className="card mb-6 grid gap-3 md:grid-cols-6">
        <div className="md:col-span-2"><label className="label">Department</label><select className="input" name="departmentId">{depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <div className="md:col-span-2"><label className="label">Delegate (alternative approving authority)</label><select className="input" name="delegateId">{emps.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.designation})</option>)}</select></div>
        <div><label className="label">From</label><input className="input" type="date" name="startDate" defaultValue={ymd(today)} required /></div>
        <div><label className="label">To</label><input className="input" type="date" name="endDate" required /></div>
        <div className="md:col-span-5"><input className="input" name="remarks" placeholder="Remarks (e.g. HoD on tour)" /></div>
        <button className="btn">Add delegation</button>
      </form>
      <div className="card">
        {rows.length ? (
          <table className="tbl">
            <thead><tr><th>Department</th><th>Delegate</th><th>Period</th><th>Remarks</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.department.name}</td><td>{r.delegate.name}</td><td>{fmtDate(r.startDate)} – {fmtDate(r.endDate)}</td><td>{r.remarks}</td>
                  <td>{r.startDate <= today && r.endDate >= today ? <Badge tone="green">Active</Badge> : r.endDate < today ? <Badge>Ended</Badge> : <Badge tone="blue">Upcoming</Badge>}</td>
                  <td><form action={deleteDelegationAction}><input type="hidden" name="id" value={r.id} /><button className="btn-secondary btn-sm">Remove</button></form></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No delegations.</Empty>}
      </div>
    </div>
  );
}
