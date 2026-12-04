import Link from "next/link";
import { hasRole, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { monthRange, overlapDays, shiftDaySummary } from "@/lib/posting";
import { addDays, dateOnly, fmtDate, fmtDateTime, todayIST, ymd } from "@/lib/time";
import { Badge, Empty, Flash, PageHeader, Stat } from "@/components/ui";
import { addPostingAction, cancelPostingAction, saveRegionsAction } from "../../actions";

export default async function ShiftDutyPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const staff = hasRole(u, "HOD", "SHIFT_INCHARGE");
  const isAdmin = u.roles.includes("ADMIN");
  const today = todayIST();

  const month = monthRange(today);
  let from = month.from, to = month.to;
  try { if (sp.from) from = dateOnly(sp.from); if (sp.to) to = dateOnly(sp.to); } catch { /* keep the current month */ }
  if (to < from) [from, to] = [to, from];
  if (to.getTime() - from.getTime() > 400 * 86_400_000) to = addDays(from, 400);
  const dept = staff ? sp.dept || undefined : undefined;

  const [settings, depts, employees, shiftTypes, rows, entries] = await Promise.all([
    getSettings(),
    staff ? prisma.department.findMany({ orderBy: { name: "asc" } }) : Promise.resolve([]),
    staff ? prisma.employee.findMany({ where: { active: true }, include: { department: true }, orderBy: { name: "asc" } }) : Promise.resolve([]),
    prisma.shiftType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    shiftDaySummary({ from, to, dept, employeeId: staff ? undefined : u.id }),
    prisma.shiftPosting.findMany({
      where: {
        startDate: { lte: to }, endDate: { gte: from },
        ...(staff ? (dept ? { employee: { departmentId: dept } } : {}) : { employeeId: u.id }),
      },
      include: { employee: { include: { department: true } }, approver: true, createdBy: true },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const regions = [...new Set([...settings.shiftRegions, ...rows.flatMap((r) => Object.keys(r.regionDays))])];
  const shown = rows.filter((r) => r.totalDays || r.pendingDays || !staff).sort((a, b) => b.totalDays - a.totalDays || a.name.localeCompare(b.name));
  const totalDays = shown.reduce((s, r) => s + r.totalDays, 0);
  const pending = entries.filter((e) => e.status === "PENDING").length;
  const qs = (f: Date, t: Date) => `/shift-duty?${new URLSearchParams({ from: ymd(f), to: ymd(t), ...(dept ? { dept } : {}) })}`;
  const prev = monthRange(addDays(from, -1));
  const next = monthRange(addDays(month.to, 1));
  const exportQs = new URLSearchParams({ from: ymd(from), to: ymd(to), ...(dept ? { dept } : {}) });

  return (
    <div>
      <Flash sp={sp} />
      <PageHeader
        title="Shift duty & days in shift"
        subtitle={`Record shift duty at a region for a period; the HoD approves it. Today: ${fmtDate(today)}.`}
        actions={staff ? <>
          <a className="btn-secondary" href={`/api/reports/shift-days?${exportQs}&format=xlsx`}>Export Excel</a>
          <a className="btn-secondary" href={`/api/reports/shift-days?${exportQs}&format=pdf`}>Export PDF</a>
        </> : undefined}
      />

      <form action={addPostingAction} className="card mb-6 grid gap-3 md:grid-cols-12">
        <div className="card-title md:col-span-12">Add shift duty</div>
        {staff ? (
          <div className="md:col-span-3"><label className="label">Executive</label>
            <select className="input" name="employeeId" defaultValue={u.id}>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.empCode}, {e.department.code})</option>)}
            </select></div>
        ) : (
          <div className="md:col-span-3"><label className="label">Executive</label><input className="input" value={`${u.name} (${u.empCode})`} disabled /></div>
        )}
        <div className="md:col-span-2"><label className="label">Region</label>
          <select className="input" name="region" required>{settings.shiftRegions.map((r) => <option key={r}>{r}</option>)}</select></div>
        <div className="md:col-span-2"><label className="label">From date</label><input className="input" type="date" name="from" required defaultValue={ymd(today)} /></div>
        <div className="md:col-span-2"><label className="label">To date</label><input className="input" type="date" name="to" required defaultValue={ymd(today)} /></div>
        <div className="md:col-span-3"><label className="label">Purpose / remarks</label><input className="input" name="purpose" placeholder="Optional" /></div>
        <div className="flex flex-wrap items-center gap-3 md:col-span-12">
          <button className="btn">Submit for HoD approval</button>
          <span className="muted">Goes to the executive&apos;s HoD (or delegate). Overlapping entries for the same executive are refused. Every change is logged in the audit trail.</span>
        </div>
      </form>

      <form className="card mb-4 flex flex-wrap items-end gap-2" action="/shift-duty">
        <div><label className="label">From</label><input className="input" type="date" name="from" defaultValue={ymd(from)} /></div>
        <div><label className="label">To</label><input className="input" type="date" name="to" defaultValue={ymd(to)} /></div>
        {staff && (
          <div><label className="label">Department</label>
            <select name="dept" defaultValue={dept ?? ""} className="input w-56"><option value="">All</option>{depts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
        )}
        <button className="btn">Show</button>
        <Link className="btn-secondary" href={qs(prev.from, prev.to)}>Previous month</Link>
        <Link className="btn-secondary" href={qs(month.from, month.to)}>This month</Link>
        <Link className="btn-secondary" href={qs(next.from, next.to)}>Next month</Link>
      </form>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Period" value={`${overlapDays(from, to, from, to)} days`} />
        <Stat label={staff ? "Executives in shift" : "My days in shift"} value={staff ? shown.filter((r) => r.totalDays).length : totalDays} tone="text-blue-700" />
        <Stat label="Total shift days" value={totalDays} tone="text-emerald-700" />
        <Stat label="Pending HoD approval" value={pending} tone="text-amber-700" />
      </div>

      <div className="card mb-6">
        <div className="card-title">Days in shift per executive · {fmtDate(from)} – {fmtDate(to)}</div>
        {shown.length ? (
          <table className="tbl">
            <thead>
              <tr>
                <th>Code</th><th>Executive</th><th>Department</th>
                {regions.map((r) => <th key={r} className="text-right">{r}</th>)}
                {shiftTypes.map((s) => <th key={s.id} className="text-right" title={`${s.name} shifts rostered in this app`}>{s.code}</th>)}
                <th className="text-right">Total days</th><th className="text-right">Pending</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{r.empCode}</td>
                  <td><div className="font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{r.designation}</div></td>
                  <td>{r.department}</td>
                  {regions.map((g) => <td key={g} className="text-right tabular-nums">{r.regionDays[g] || "—"}</td>)}
                  {shiftTypes.map((s) => <td key={s.id} className="text-right tabular-nums">{r.rostered[s.code] || "—"}</td>)}
                  <td className="text-right font-bold tabular-nums">{r.totalDays}</td>
                  <td className="text-right tabular-nums">{r.pendingDays ? <Badge tone="amber">{r.pendingDays}</Badge> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>No shift days in this period.</Empty>}
        <p className="muted mt-3">
          Region columns count approved shift-duty days. {shiftTypes.map((s) => s.code).join(" / ")} count shifts rostered in this app.
          Total days counts each calendar day once, so a rostered shift during a posting is not double-counted. Pending days are not included in the total.
        </p>
      </div>

      <div className="card mb-6">
        <div className="card-title">Shift duty entries ({entries.length})</div>
        {entries.length ? (
          <table className="tbl">
            <thead><tr><th>Executive</th><th>Region</th><th>Period</th><th className="text-right">Days</th><th>Purpose</th><th>Status</th><th>HoD</th><th>Entered</th><th></th></tr></thead>
            <tbody>
              {entries.map((e) => {
                const canCancel = (e.employeeId === u.id || e.createdById === u.id || isAdmin) && (e.status === "PENDING" || (e.status === "APPROVED" && e.startDate > today));
                return (
                  <tr key={e.id}>
                    <td><div className="font-medium">{e.employee.name}</div><div className="text-xs text-muted-foreground">{e.employee.empCode} · {e.employee.department.code}</div></td>
                    <td>{e.region}</td>
                    <td className="whitespace-nowrap">{fmtDate(e.startDate)} – {fmtDate(e.endDate)}</td>
                    <td className="text-right tabular-nums">{overlapDays(e.startDate, e.endDate, e.startDate, e.endDate)}</td>
                    <td>{e.purpose ?? ""}</td>
                    <td><Badge>{e.status}</Badge>{e.remarks && <div className="mt-1 text-xs text-muted-foreground">{e.remarks}</div>}</td>
                    <td>{e.approver?.name ?? "—"}{e.decidedAt && <div className="text-xs text-muted-foreground">{fmtDateTime(e.decidedAt)}</div>}</td>
                    <td className="whitespace-nowrap">{fmtDateTime(e.createdAt)}{e.createdById !== e.employeeId && <div className="text-xs text-muted-foreground">by {e.createdBy.name}</div>}</td>
                    <td>{canCancel && <form action={cancelPostingAction}><input type="hidden" name="id" value={e.id} /><button className="btn-secondary btn-sm">Cancel</button></form>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <Empty>No shift duty entries overlap this period.</Empty>}
      </div>

      {isAdmin && (
        <form action={saveRegionsAction} className="card grid gap-3 md:grid-cols-12 md:items-end">
          <div className="card-title md:col-span-12">Regions (administrator)</div>
          <div className="md:col-span-9"><label className="label">Regions / control rooms, comma separated</label>
            <input className="input" name="regions" defaultValue={settings.shiftRegions.join(", ")} /></div>
          <div className="md:col-span-3"><button className="btn w-full">Save regions</button></div>
        </form>
      )}
    </div>
  );
}
