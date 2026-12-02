import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Flash, PageHeader } from "@/components/ui";
import { saveShiftTypeAction } from "../../../actions";

export default async function ShiftsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser("ADMIN");
  const shifts = await prisma.shiftType.findMany({ orderBy: { sortOrder: "asc" } });
  const Row = ({ s }: { s?: (typeof shifts)[number] }) => (
    <form action={saveShiftTypeAction} className="grid grid-cols-2 items-center gap-2 md:grid-cols-12 border-b border-slate-100 py-2">
      <input type="hidden" name="id" value={s?.id ?? ""} />
      <input className="input md:col-span-1" name="code" defaultValue={s?.code} placeholder="Code" required />
      <input className="input col-span-2 md:col-span-2" name="name" defaultValue={s?.name} placeholder="Name" required />
      <input className="input md:col-span-1" type="time" name="startTime" defaultValue={s?.startTime} required />
      <input className="input md:col-span-1" type="time" name="endTime" defaultValue={s?.endTime} required />
      <input className="input md:col-span-2" type="number" min={0} name="requiredInCharge" defaultValue={s?.requiredInCharge ?? 1} title="Shift in-charges required" placeholder="In-charge req." />
      <input className="input md:col-span-2" type="number" min={0} name="requiredWorking" defaultValue={s?.requiredWorking ?? 1} title="Working-level staff required" placeholder="Working req." />
      <input className="input md:col-span-1" type="number" name="sortOrder" defaultValue={s?.sortOrder ?? 0} title="Display order" />
      <label className="md:col-span-1 text-xs"><input type="checkbox" name="active" defaultChecked={s?.active ?? true} /> Active</label>
      <button className="btn md:col-span-1">{s ? "Save" : "Add"}</button>
    </form>
  );
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Shift master" subtitle="Shift timings (IST) and staffing requirements. A shift whose end is before its start runs past midnight." />
      <div className="card">
        <div className="hidden grid-cols-12 gap-2 pb-1 text-xs md:grid font-semibold uppercase text-slate-500">
          <div className="md:col-span-1">Code</div><div className="md:col-span-2">Name</div><div className="md:col-span-1">Start</div><div className="md:col-span-1">End</div>
          <div className="md:col-span-2">In-charge req.</div><div className="md:col-span-2">Working req.</div><div className="md:col-span-1">Order</div>
        </div>
        {shifts.map((s) => <Row key={s.id} s={s} />)}
        <div className="mt-3 text-sm font-semibold">Add shift</div>
        <Row />
      </div>
    </div>
  );
}
