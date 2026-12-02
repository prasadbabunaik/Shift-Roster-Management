import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { coverage } from "@/lib/roster";
import { addDays, dateOnly, fmtDate, todayIST, ymd } from "@/lib/time";
import { Badge, Empty, Flash, PageHeader, categoryLabel } from "@/components/ui";
import { addAssignmentAction, cancelAssignmentAction, copyWeekAction, overrideAction, requestReplacementAction } from "../../actions";

type SP = Record<string, string | undefined>;
const COLORS = ["bg-amber-100 text-amber-900", "bg-sky-100 text-sky-900", "bg-indigo-200 text-indigo-900", "bg-emerald-100 text-emerald-900", "bg-rose-100 text-rose-900"];

function range(view: string, anchor: Date) {
  if (view === "day") return { from: anchor, to: anchor, prev: addDays(anchor, -1), next: addDays(anchor, 1) };
  if (view === "week") {
    const dow = (anchor.getUTCDay() + 6) % 7; // Monday start
    const from = addDays(anchor, -dow);
    return { from, to: addDays(from, 6), prev: addDays(from, -7), next: addDays(from, 7) };
  }
  const y = anchor.getUTCFullYear();
  const m = anchor.getUTCMonth();
  if (view === "year") return { from: new Date(Date.UTC(y, 0, 1)), to: new Date(Date.UTC(y, 11, 31)), prev: new Date(Date.UTC(y - 1, 0, 1)), next: new Date(Date.UTC(y + 1, 0, 1)) };
  return { from: new Date(Date.UTC(y, m, 1)), to: new Date(Date.UTC(y, m + 1, 0)), prev: new Date(Date.UTC(y, m - 1, 1)), next: new Date(Date.UTC(y, m + 1, 1)) };
}

export default async function RosterPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const view = ["day", "week", "month", "year"].includes(sp.view ?? "") ? sp.view! : "week";
  const anchor = sp.date ? dateOnly(sp.date) : todayIST();
  const { from, to, prev, next } = range(view, anchor);
  const canEdit = hasRole(u, "SHIFT_INCHARGE");
  const isAdmin = u.roles.includes("ADMIN");

  const where: Prisma.ShiftAssignmentWhereInput = {
    date: { gte: from, lte: to },
    status: { in: ["ACTIVE", "REPLACED"] },
    ...(sp.mine ? { employeeId: u.id } : {}),
    ...(sp.emp ? { employeeId: sp.emp } : {}),
    ...(sp.dept ? { employee: { departmentId: sp.dept } } : {}),
    ...(sp.cat ? { category: sp.cat as "WORKING" | "IN_CHARGE" } : {}),
  };
  const [assignments, shiftTypes, depts, employees, holidays] = await Promise.all([
    prisma.shiftAssignment.findMany({
      where,
      include: { shiftType: true, employee: { include: { department: true } }, originalEmployee: true, replacementRequests: { where: { status: "PENDING_APPROVAL" } } },
      orderBy: [{ startsAt: "asc" }, { category: "desc" }],
    }),
    prisma.shiftType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.employee.findMany({ where: { active: true }, orderBy: { name: "asc" }, include: { department: true } }),
    prisma.holiday.findMany({ where: { date: { gte: from, lte: to } } }),
  ]);
  const color = (id: string) => COLORS[Math.max(0, shiftTypes.findIndex((s) => s.id === id)) % COLORS.length];
  const q = (o: SP) => {
    const p = new URLSearchParams();
    const merged = { view, date: ymd(anchor), dept: sp.dept, emp: sp.emp, cat: sp.cat, mine: sp.mine, ...o };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/roster?${p}`;
  };
  const title = view === "day" ? fmtDate(from) : view === "year" ? String(from.getUTCFullYear()) : view === "month" ? from.toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }) : `${fmtDate(from)} – ${fmtDate(to)}`;

  return (
    <div>
      <Flash sp={sp} />
      <PageHeader
        title="Shift roster"
        subtitle={title}
        actions={
          <>
            <a className="btn-secondary no-print" href={`/api/reports/roster?format=xlsx&from=${ymd(from)}&to=${ymd(to)}${sp.dept ? `&dept=${sp.dept}` : ""}`}>Excel</a>
            <a className="btn-secondary no-print" href={`/api/reports/roster?format=pdf&from=${ymd(from)}&to=${ymd(to)}${sp.dept ? `&dept=${sp.dept}` : ""}`}>PDF</a>
          </>
        }
      />

      <div className="no-print mb-4 flex flex-wrap items-end gap-2">
        <div className="flex overflow-hidden rounded-md border border-slate-300 bg-white text-sm">
          {["day", "week", "month", "year"].map((v) => (
            <Link key={v} href={q({ view: v })} className={`px-3 py-2 capitalize sm:py-1.5 ${v === view ? "bg-brand-600 text-white" : "hover:bg-slate-50"}`}>{v}</Link>
          ))}
        </div>
        <div className="flex gap-1">
          <Link className="btn-secondary" href={q({ date: ymd(prev) })} aria-label="Previous">‹</Link>
          <Link className="btn-secondary" href={q({ date: ymd(todayIST()) })}>Today</Link>
          <Link className="btn-secondary" href={q({ date: ymd(next) })} aria-label="Next">›</Link>
        </div>
        <details className="w-full sm:hidden" open={!!(sp.dept || sp.emp || sp.cat || sp.mine)}>
          <summary className="btn-secondary w-full cursor-pointer list-none">Filters{!!(sp.dept || sp.emp || sp.cat || sp.mine) ? " (active)" : ""}</summary>
          <div className="mt-2">
              <form className="flex flex-wrap items-end gap-2" action="/roster">
          <input type="hidden" name="view" value={view} />
          <input type="date" name="date" defaultValue={ymd(anchor)} className="input w-40" />
          <select name="dept" defaultValue={sp.dept ?? ""} className="input w-48">
            <option value="">All departments</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select name="emp" defaultValue={sp.emp ?? ""} className="input w-48">
            <option value="">All employees</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <select name="cat" defaultValue={sp.cat ?? ""} className="input w-44">
            <option value="">All categories</option>
            <option value="IN_CHARGE">Shift In-charge</option>
            <option value="WORKING">Working level</option>
          </select>
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="mine" value="1" defaultChecked={!!sp.mine} /> Only mine</label>
          <button className="btn">Apply</button>
        </form>
          </div>
        </details>
        <div className="hidden sm:block">
        <form className="flex flex-wrap items-end gap-2" action="/roster">
          <input type="hidden" name="view" value={view} />
          <input type="date" name="date" defaultValue={ymd(anchor)} className="input w-40" />
          <select name="dept" defaultValue={sp.dept ?? ""} className="input w-48">
            <option value="">All departments</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select name="emp" defaultValue={sp.emp ?? ""} className="input w-48">
            <option value="">All employees</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <select name="cat" defaultValue={sp.cat ?? ""} className="input w-44">
            <option value="">All categories</option>
            <option value="IN_CHARGE">Shift In-charge</option>
            <option value="WORKING">Working level</option>
          </select>
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="mine" value="1" defaultChecked={!!sp.mine} /> Only mine</label>
          <button className="btn">Apply</button>
        </form>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-3 text-xs text-slate-600">
        {shiftTypes.map((s) => <span key={s.id} className={`rounded px-1.5 py-0.5 ${color(s.id)}`}>{s.code} = {s.name} {s.startTime}–{s.endTime}</span>)}
        <span><b>Bold</b> = Shift In-charge</span>
        <span className="rounded bg-purple-100 px-1.5 text-purple-800">◆ replacement duty</span>
        <span className="line-through">struck</span> = original (replaced)
      </div>

      {view === "day" && <DayView {...{ assignments, shiftTypes, from, u, canEdit, isAdmin, employees, color }} />}
      {(view === "week" || view === "month") && <GridView {...{ assignments, from, to, color, holidays, u, coverageData: await coverage(from, to), shiftTypes }} />}
      {view === "year" && <YearView assignments={assignments} />}

      {isAdmin && view === "week" && (
        <form action={copyWeekAction} className="card no-print mt-4 flex flex-wrap items-end gap-2">
          <div className="w-full text-sm font-semibold">Copy this week&apos;s base roster to another week</div>
          <input type="hidden" name="from" value={ymd(from)} />
          <div><label className="label">Target week (Monday)</label><input className="input" type="date" name="to" defaultValue={ymd(addDays(from, 7))} required /></div>
          <button className="btn">Copy week</button>
          <span className="muted">Conflicting assignments (leave, rest period, overlaps) are skipped and listed in the audit trail.</span>
        </form>
      )}
    </div>
  );
}

type A = Awaited<ReturnType<typeof prisma.shiftAssignment.findMany<{ include: { shiftType: true; employee: { include: { department: true } }; originalEmployee: true; replacementRequests: true } }>>>[number];

function DayView({ assignments, shiftTypes, from, u, canEdit, isAdmin, employees, color }: {
  assignments: A[]; shiftTypes: { id: string; name: string; code: string; startTime: string; endTime: string; requiredWorking: number; requiredInCharge: number }[];
  from: Date; u: { id: string }; canEdit: boolean; isAdmin: boolean; employees: { id: string; name: string; empCode: string; department: { code: string } }[]; color: (id: string) => string;
}) {
  const now = new Date();
  return (
    <div className="space-y-4">
      {shiftTypes.map((st) => {
        const here = assignments.filter((a) => a.shiftTypeId === st.id);
        const active = here.filter((a) => a.status === "ACTIVE");
        const ic = active.filter((a) => a.category === "IN_CHARGE").length;
        const w = active.filter((a) => a.category === "WORKING").length;
        return (
          <div key={st.id} className="card">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
              <div className="font-semibold"><span className={`mr-2 rounded px-1.5 ${color(st.id)}`}>{st.code}</span>{st.name} shift · {st.startTime}–{st.endTime}</div>
              <div className="text-sm">
                In-charge <b className={ic < st.requiredInCharge ? "text-red-600" : "text-green-700"}>{ic}/{st.requiredInCharge}</b> · Working <b className={w < st.requiredWorking ? "text-red-600" : "text-green-700"}>{w}/{st.requiredWorking}</b>
                {(ic < st.requiredInCharge || w < st.requiredWorking) && <Badge tone="red">SHORTAGE</Badge>}
              </div>
            </div>
            {here.length ? (
              <table className="tbl">
                <thead><tr><th>Employee</th><th className="hidden sm:table-cell">Dept</th><th className="hidden sm:table-cell">Category</th><th>Status</th><th className="no-print">Actions</th></tr></thead>
                <tbody>
                  {here.map((a) => (
                    <tr key={a.id} className={a.status === "REPLACED" ? "text-slate-400" : ""}>
                      <td className={a.status === "REPLACED" ? "line-through" : a.category === "IN_CHARGE" ? "font-semibold" : ""}>
                        {a.employee.name} <span className="text-xs text-slate-400">{a.employee.empCode}</span>
                        {a.isReplacement && <div className="text-xs text-purple-700">◆ replacing {a.originalEmployee?.name}</div>}
                        {a.overrideReason && <div className="text-xs text-amber-700">Override: {a.overrideReason}</div>}
                      </td>
                      <td className="hidden sm:table-cell">{a.employee.department.code}</td>
                      <td className="hidden sm:table-cell">{categoryLabel(a.category)}</td>
                      <td>
                        <Badge>{a.status}</Badge>{" "}
                        {a.replacementRequests.length > 0 && <Link className="link text-xs" href={`/replacements/${a.replacementRequests[0].id}`}>replacement in progress</Link>}
                      </td>
                      <td className="no-print">
                        {a.status === "ACTIVE" && a.startsAt > now && (
                          <div className="flex flex-col gap-1">
                            {a.employeeId === u.id && !a.replacementRequests.length && (
                              <details>
                                <summary className="link cursor-pointer text-xs">Request replacement</summary>
                                <form action={requestReplacementAction} className="mt-1 flex gap-1">
                                  <input type="hidden" name="assignmentId" value={a.id} />
                                  <input className="input" name="reason" placeholder="Reason" required />
                                  <button className="btn btn-sm">Submit</button>
                                </form>
                              </details>
                            )}
                            {canEdit && (
                              <details>
                                <summary className="cursor-pointer text-xs text-red-600">Remove…</summary>
                                <form action={cancelAssignmentAction} className="mt-1 flex gap-1">
                                  <input type="hidden" name="id" value={a.id} />
                                  <input className="input" name="reason" placeholder="Mandatory justification" required />
                                  <button className="btn-danger btn-sm">Remove</button>
                                </form>
                              </details>
                            )}
                            {isAdmin && (
                              <details>
                                <summary className="cursor-pointer text-xs text-amber-700">Manual override…</summary>
                                <form action={overrideAction} className="mt-1 space-y-1">
                                  <input type="hidden" name="id" value={a.id} />
                                  <select name="employeeId" className="input" required>
                                    {employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.department.code})</option>)}
                                  </select>
                                  <input className="input" name="reason" placeholder="Mandatory justification" required />
                                  <button className="btn btn-sm">Reassign</button>
                                </form>
                              </details>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty>Nobody rostered.</Empty>}
            {canEdit && (
              <form action={addAssignmentAction} className="no-print mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                <input type="hidden" name="date" value={ymd(from)} />
                <input type="hidden" name="shiftTypeId" value={st.id} />
                <div><label className="label">Add employee</label>
                  <select name="employeeId" className="input w-56" required>
                    {employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.department.code})</option>)}
                  </select></div>
                <div><label className="label">As</label>
                  <select name="category" className="input w-40"><option value="WORKING">Working level</option><option value="IN_CHARGE">Shift In-charge</option></select></div>
                <div className="flex-1"><label className="label">Override justification (only if conflicts)</label><input className="input" name="overrideReason" /></div>
                <button className="btn">Add</button>
              </form>
            )}
          </div>
        );
      })}
    </div>
  );
}

function GridView({ assignments, from, to, color, holidays, u, coverageData, shiftTypes }: {
  assignments: A[]; from: Date; to: Date; color: (id: string) => string; holidays: { date: Date; name: string }[]; u: { id: string };
  coverageData: Awaited<ReturnType<typeof coverage>>; shiftTypes: { id: string; code: string }[];
}) {
  const days: Date[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const people = new Map<string, A["employee"]>();
  for (const a of assignments) people.set(a.employeeId, a.employee);
  const rows = [...people.values()].sort((a, b) => a.department.code.localeCompare(b.department.code) || a.name.localeCompare(b.name));
  if (!rows.length) return <div className="card"><Empty>No assignments in this period for the selected filters.</Empty></div>;
  const hol = new Map(holidays.map((h) => [h.date.getTime(), h.name]));
  const today = todayIST().getTime();
  return (
    <div className="card overflow-x-auto p-0">
      <table className="min-w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 border-b border-r border-slate-200 bg-slate-50 px-2 py-1 text-left">Employee</th>
            {days.map((d) => (
              <th key={d.getTime()} title={hol.get(d.getTime())} className={`border-b border-slate-200 px-1 py-1 text-center font-medium ${d.getTime() === today ? "bg-brand-100" : hol.has(d.getTime()) ? "bg-rose-50" : [0, 6].includes(d.getUTCDay()) ? "bg-slate-100" : "bg-slate-50"}`}>
                <Link href={`/roster?view=day&date=${ymd(d)}`} className="hover:underline">
                  <div>{d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }).slice(0, 2)}</div>
                  <div>{d.getUTCDate()}</div>
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} className={e.id === u.id ? "bg-yellow-50" : ""}>
              <td className="sticky left-0 z-10 whitespace-nowrap border-r border-b border-slate-100 bg-white px-2 py-1">
                {e.name} <span className="text-slate-400">{e.department.code}</span>
              </td>
              {days.map((d) => {
                const cell = assignments.filter((a) => a.employeeId === e.id && a.date.getTime() === d.getTime());
                return (
                  <td key={d.getTime()} className="border-b border-slate-100 px-0.5 py-0.5 text-center">
                    {cell.map((a) => (
                      <div key={a.id} title={`${a.shiftType.name} · ${categoryLabel(a.category)}${a.isReplacement ? ` · replacing ${a.originalEmployee?.name}` : ""}${a.status === "REPLACED" ? " · REPLACED" : ""}`}
                        className={`rounded px-1 ${a.status === "REPLACED" ? "text-slate-400 line-through" : a.isReplacement ? "bg-purple-200 text-purple-900" : color(a.shiftTypeId)} ${a.category === "IN_CHARGE" ? "font-bold" : ""}`}>
                        {a.isReplacement ? "◆" : ""}{a.shiftType.code}
                      </div>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
          {shiftTypes.map((st) => (
            <tr key={st.id} className="bg-slate-50">
              <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-2 py-1 font-medium">Coverage {st.code}</td>
              {days.map((d) => {
                const c = coverageData.find((x) => x.shift.id === st.id && x.date.getTime() === d.getTime());
                const short = c && (c.shortWorking || c.shortInCharge);
                return <td key={d.getTime()} title={c ? `IC ${c.inCharge}/${c.shift.requiredInCharge}, W ${c.working}/${c.shift.requiredWorking}` : ""} className={`px-0.5 text-center ${short ? "font-bold text-red-600" : "text-green-700"}`}>{short ? `-${c!.shortWorking + c!.shortInCharge}` : "✓"}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function YearView({ assignments }: { assignments: A[] }) {
  const people = new Map<string, A["employee"]>();
  for (const a of assignments) people.set(a.employeeId, a.employee);
  const rows = [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
  const months = Array.from({ length: 12 }, (_, i) => i);
  if (!rows.length) return <div className="card"><Empty>No assignments this year.</Empty></div>;
  return (
    <div className="card overflow-x-auto">
      <p className="muted mb-2">Shifts performed per month (◆ = of which replacement duties). Click a month for detail.</p>
      <table className="tbl">
        <thead><tr><th>Employee</th>{months.map((m) => <th key={m} className="text-center">{new Date(Date.UTC(2000, m, 1)).toLocaleString("en-IN", { month: "short", timeZone: "UTC" })}</th>)}<th className="text-center">Total</th></tr></thead>
        <tbody>
          {rows.map((e) => {
            const mine = assignments.filter((a) => a.employeeId === e.id && a.status === "ACTIVE");
            return (
              <tr key={e.id}>
                <td className="whitespace-nowrap">{e.name} <span className="text-xs text-slate-400">{e.department.code}</span></td>
                {months.map((m) => {
                  const ms = mine.filter((a) => a.date.getUTCMonth() === m);
                  const r = ms.filter((a) => a.isReplacement).length;
                  return <td key={m} className="text-center tabular-nums">{ms.length || ""}{r ? <span className="text-purple-700"> ◆{r}</span> : ""}</td>;
                })}
                <td className="text-center font-semibold tabular-nums">{mine.length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
