import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { WEEKDAYS } from "@/lib/time";
import { Badge, Flash, PageHeader } from "@/components/ui";
import { saveEmployeeAction } from "../../../actions";

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser("ADMIN");
  const [emps, depts] = await Promise.all([
    prisma.employee.findMany({
      where: { ...(sp.q ? { OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { empCode: { contains: sp.q, mode: "insensitive" } }] } : {}), ...(sp.dept ? { departmentId: sp.dept } : {}) },
      include: { department: true }, orderBy: [{ active: "desc" }, { empCode: "asc" }],
    }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
  ]);
  const edit = sp.edit === "new" ? null : emps.find((e) => e.id === sp.edit) ?? (sp.edit ? await prisma.employee.findUnique({ where: { id: sp.edit } }) : null);
  const showForm = sp.edit === "new" || !!edit;
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Employee & eligibility master" subtitle="Eligibility for Category I (working level) and Category II (shift in-charge) is independent of department."
        actions={<Link className="btn" href="/admin/employees?edit=new">Add employee</Link>} />
      {showForm && (
        <form action={saveEmployeeAction} className="card mb-6 grid gap-3 md:grid-cols-4">
          <input type="hidden" name="id" value={edit?.id ?? ""} />
          <div className="md:col-span-4 font-semibold">{edit ? `Edit ${edit.name}` : "New employee"}</div>
          <div><label className="label">Employee code</label><input className="input" name="empCode" defaultValue={edit?.empCode} required /></div>
          <div><label className="label">Name</label><input className="input" name="name" defaultValue={edit?.name} required /></div>
          <div><label className="label">Official email</label><input className="input" type="email" name="email" defaultValue={edit?.email} required /></div>
          <div><label className="label">Designation</label><input className="input" name="designation" defaultValue={edit?.designation} required /></div>
          <div><label className="label">Department</label><select className="input" name="departmentId" defaultValue={edit?.departmentId}>{depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          <div><label className="label">Weekly off</label><select className="input" name="weeklyOff" defaultValue={edit?.weeklyOff ?? ""}><option value="">Rotational / none</option>{WEEKDAYS.map((w, i) => <option key={w} value={i}>{w}</option>)}</select></div>
          <div><label className="label">{edit ? "Reset password (optional)" : "Initial password"}</label><input className="input" type="password" name="password" minLength={10} /></div>
          <div className="flex items-end"><label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={edit?.active ?? true} /> Active</label></div>
          <div className="md:col-span-2">
            <div className="label">Replacement eligibility</div>
            <label className="mr-4 text-sm"><input type="checkbox" name="eligibleWorking" defaultChecked={edit?.eligibleWorking ?? false} /> Category I — Working level</label>
            <label className="text-sm"><input type="checkbox" name="eligibleInCharge" defaultChecked={edit?.eligibleInCharge ?? false} /> Category II — Shift In-charge</label>
          </div>
          <div className="md:col-span-2">
            <div className="label">Roles</div>
            {(["EMPLOYEE", "HOD", "SHIFT_INCHARGE", "ADMIN"] as const).map((r) => (
              <label key={r} className="mr-3 text-sm"><input type="checkbox" name={`role_${r}`} defaultChecked={edit ? edit.roles.includes(r) : r === "EMPLOYEE"} /> {r.replace("_", " ")}</label>
            ))}
          </div>
          <div className="md:col-span-4 flex gap-2"><button className="btn">Save</button><Link href="/admin/employees" className="btn-secondary">Close</Link></div>
        </form>
      )}
      <form className="mb-3 flex gap-2" action="/admin/employees">
        <input className="input w-64" name="q" placeholder="Search name or code" defaultValue={sp.q} />
        <select className="input w-56" name="dept" defaultValue={sp.dept ?? ""}><option value="">All departments</option>{depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <button className="btn-secondary">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Code</th><th>Name</th><th>Department</th><th>Designation</th><th>Roles</th><th>Cat I</th><th>Cat II</th><th>Weekly off</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {emps.map((e) => (
              <tr key={e.id} className={e.active ? "" : "text-slate-400"}>
                <td>{e.empCode}</td><td>{e.name}<div className="text-xs text-slate-400">{e.email}</div></td><td>{e.department.code}</td><td>{e.designation}</td>
                <td className="text-xs">{e.roles.filter((r) => r !== "EMPLOYEE").join(", ")}</td>
                <td>{e.eligibleWorking ? "✓" : ""}</td><td>{e.eligibleInCharge ? "✓" : ""}</td>
                <td>{e.weeklyOff == null ? "Rotational" : WEEKDAYS[e.weeklyOff].slice(0, 3)}</td>
                <td>{e.active ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>}</td>
                <td><Link className="link" href={`/admin/employees?edit=${e.id}`}>Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
