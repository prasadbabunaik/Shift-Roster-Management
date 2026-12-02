import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Flash, PageHeader } from "@/components/ui";
import { saveDepartmentAction } from "../../../actions";

export default async function DepartmentsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser("ADMIN");
  const [depts, emps] = await Promise.all([
    prisma.department.findMany({ include: { hod: true, _count: { select: { employees: true } } }, orderBy: { name: "asc" } }),
    prisma.employee.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const Row = ({ d }: { d?: (typeof depts)[number] }) => (
    <form action={saveDepartmentAction} className="grid grid-cols-2 items-center gap-2 md:grid-cols-12 border-b border-slate-100 py-2">
      <input type="hidden" name="id" value={d?.id ?? ""} />
      <input className="input md:col-span-2" name="code" defaultValue={d?.code} placeholder="Code" required />
      <input className="input col-span-2 md:col-span-4" name="name" defaultValue={d?.name} placeholder="Department name" required />
      <select className="input col-span-2 md:col-span-4" name="hodId" defaultValue={d?.hodId ?? ""}>
        <option value="">— No HoD —</option>
        {emps.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.empCode})</option>)}
      </select>
      <div className="md:col-span-1 text-center text-xs text-slate-500">{d ? `${d._count.employees} staff` : ""}</div>
      <button className="btn md:col-span-1">{d ? "Save" : "Add"}</button>
    </form>
  );
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Department master & HoD mapping" subtitle="Leave and replacement approvals are routed to the HoD (or active delegate) of the relevant department." />
      <div className="card">
        {depts.map((d) => <Row key={d.id} d={d} />)}
        <div className="mt-3 text-sm font-semibold">Add department</div>
        <Row />
      </div>
    </div>
  );
}
