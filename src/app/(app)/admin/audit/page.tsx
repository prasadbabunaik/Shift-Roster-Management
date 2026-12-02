import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateOnly, dayRangeInterval, fmtDateTime } from "@/lib/time";
import { PageHeader } from "@/components/ui";

const ENTITIES = ["LeaveRequest", "ReplacementRequest", "ShiftAssignment", "Employee", "Department", "HodDelegation", "ShiftType", "Holiday", "Settings", "Roster", "Unavailability", "Report", "Auth"];

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser("ADMIN");
  const where: Prisma.AuditLogWhereInput = {
    ...(sp.entity ? { entity: sp.entity } : {}),
    ...(sp.q ? { OR: [{ actorName: { contains: sp.q, mode: "insensitive" } }, { subjectName: { contains: sp.q, mode: "insensitive" } }, { remarks: { contains: sp.q, mode: "insensitive" } }, { entityId: sp.q }] } : {}),
    ...(sp.date ? (() => { const iv = dayRangeInterval(dateOnly(sp.date), dateOnly(sp.date)); return { createdAt: { gte: iv.start, lt: iv.end } }; })() : {}),
  };
  const page = Math.max(1, Number(sp.page ?? 1));
  const rows = await prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, skip: (page - 1) * 100 });
  const next = new URLSearchParams({ ...sp, page: String(page + 1) });
  return (
    <div>
      <PageHeader title="Audit trail" subtitle="Immutable record of applications, replacement decisions, approvals, rejections, overrides and configuration changes." />
      <form className="card mb-4 flex flex-wrap items-end gap-2" action="/admin/audit">
        <select className="input w-56" name="entity" defaultValue={sp.entity ?? ""}><option value="">All records</option>{ENTITIES.map((e) => <option key={e}>{e}</option>)}</select>
        <input className="input w-64" name="q" placeholder="Search person, remarks or record ID" defaultValue={sp.q} />
        <input className="input w-44" type="date" name="date" defaultValue={sp.date} />
        <button className="btn">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>When</th><th>Record</th><th>Action</th><th>By</th><th>Employee</th><th>Previous → revised</th><th>Remarks</th></tr></thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td>
                <td className="text-xs">{l.entity}<div className="text-slate-400">{l.entityId.slice(0, 12)}</div></td>
                <td>{l.action}</td><td>{l.actorName}</td><td>{l.subjectName}</td>
                <td className="whitespace-nowrap text-xs">{l.previousStatus ?? "—"} → {l.newStatus ?? "—"}</td>
                <td className="max-w-md text-xs">{l.remarks}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 100 && <a className="link mt-2 inline-block text-sm" href={`/admin/audit?${next}`}>Older →</a>}
      </div>
    </div>
  );
}
