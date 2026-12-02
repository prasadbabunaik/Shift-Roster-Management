import Link from "next/link";
import type { Prisma, ReplacementStatus } from "@prisma/client";
import { requireUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fmtDate, fmtDateTime } from "@/lib/time";
import { Badge, Empty, Flash, PageHeader, categoryLabel } from "@/components/ui";
import { requestReplacementAction } from "../../actions";

const STATUSES: ReplacementStatus[] = ["PENDING_APPROVAL", "APPROVED", "EXHAUSTED", "CANCELLED"];

export default async function ReplacementsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const seeAll = hasRole(u, "HOD", "SHIFT_INCHARGE");
  const status = STATUSES.includes(sp.status as ReplacementStatus) ? (sp.status as ReplacementStatus) : undefined;
  const where: Prisma.ReplacementRequestWhereInput = {
    ...(status ? { status } : {}),
    ...(seeAll && !sp.mine ? {} : { OR: [{ requestedById: u.id }, { attempts: { some: { candidateId: u.id } } }, { attempts: { some: { approverId: u.id } } }] }),
  };
  const [rows, myShifts] = await Promise.all([
    prisma.replacementRequest.findMany({
      where,
      include: {
        assignment: { include: { shiftType: true, employee: true } },
        resultAssignment: { include: { employee: true } },
        attempts: { include: { candidate: true }, orderBy: { iteration: "desc" }, take: 1 },
        _count: { select: { attempts: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.shiftAssignment.findMany({
      where: { employeeId: u.id, status: "ACTIVE", startsAt: { gt: new Date() }, replacementRequests: { none: { status: "PENDING_APPROVAL" } } },
      include: { shiftType: true },
      orderBy: { startsAt: "asc" },
      take: 40,
    }),
  ]);
  const tab = (s?: string) => `/replacements?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(sp.mine ? { mine: "1" } : {}) })}`;
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Shift replacements" subtitle="The system proposes the most suitable eligible and available employee; on HoD rejection the next in priority is proposed automatically." />

      {myShifts.length > 0 && (
        <form action={requestReplacementAction} className="card mb-6 flex flex-wrap items-end gap-2">
          <div className="w-full text-sm font-semibold">Request a replacement for one of my shifts</div>
          <div><label className="label">Shift</label>
            <select name="assignmentId" className="input w-80" required>
              {myShifts.map((a) => <option key={a.id} value={a.id}>{fmtDate(a.date)} · {a.shiftType.name} ({a.shiftType.startTime}–{a.shiftType.endTime}) · {categoryLabel(a.category)}</option>)}
            </select></div>
          <div className="flex-1"><label className="label">Reason</label><input className="input" name="reason" required /></div>
          <button className="btn">Request replacement</button>
        </form>
      )}

      <div className="mb-3 flex flex-wrap gap-1 text-sm">
        <Link href={tab()} className={`rounded px-2 py-1 ${!status ? "bg-brand-600 text-white" : "bg-white"}`}>All</Link>
        {STATUSES.map((s) => <Link key={s} href={tab(s)} className={`rounded px-2 py-1 ${status === s ? "bg-brand-600 text-white" : "bg-white"}`}>{s.replace("_", " ")}</Link>)}
        {seeAll && <Link href={sp.mine ? `/replacements${status ? `?status=${status}` : ""}` : `/replacements?mine=1${status ? `&status=${status}` : ""}`} className="ml-auto rounded bg-white px-2 py-1">{sp.mine ? "Show all" : "Only mine"}</Link>}
      </div>

      <div className="card">
        {rows.length ? (
          <table className="tbl">
            <thead><tr><th>Shift</th><th>Category</th><th>Original</th><th>Reason</th><th>Status</th><th>Current / final</th><th>Iterations</th><th>Raised</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><Link className="link" href={`/replacements/${r.id}`}>{fmtDate(r.assignment.date)} · {r.assignment.shiftType.name}</Link></td>
                  <td>{categoryLabel(r.category)}</td>
                  <td>{r.assignment.employee.name}</td>
                  <td className="max-w-56 truncate" title={r.reason}>{r.reason}</td>
                  <td><Badge>{r.status}</Badge></td>
                  <td>{r.resultAssignment?.employee.name ?? (r.status === "PENDING_APPROVAL" ? r.attempts[0]?.candidate.name : "—")}</td>
                  <td className="text-center">{r._count.attempts}</td>
                  <td>{fmtDateTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No replacement requests.</Empty>}
      </div>
    </div>
  );
}
