import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { checkCoverage, OFF, rotationCode, suggestedOffsets } from "@/lib/rotation";
import { addDays, dateOnly, todayIST, ymd } from "@/lib/time";
import { Badge, Empty, Flash, PageHeader, categoryLabel } from "@/components/ui";
import {
  addTeamMemberAction, deleteTeamAction, generateRosterAction, removeTeamMemberAction, saveRotationAction, saveTeamAction,
} from "../../../actions";

const COLORS = ["bg-amber-100 text-amber-900", "bg-sky-100 text-sky-900", "bg-indigo-200 text-indigo-900", "bg-emerald-100 text-emerald-900"];

export default async function RotationPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser("ADMIN");
  const s = await getSettings();
  const [teams, shiftTypes, employees] = await Promise.all([
    prisma.shiftTeam.findMany({ include: { members: { include: { employee: { include: { department: true } } }, orderBy: [{ category: "desc" }] } }, orderBy: { offsetDays: "asc" } }),
    prisma.shiftType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.employee.findMany({ where: { active: true, teamMembership: null, OR: [{ eligibleWorking: true }, { eligibleInCharge: true }] }, include: { department: true }, orderBy: { name: "asc" } }),
  ]);
  const anchor = dateOnly(s.rotationAnchorDate);
  const problems = checkCoverage(s.rotationPattern, teams, shiftTypes.map((t) => t.code));
  const today = todayIST();
  const days = Array.from({ length: s.rotationPattern.length * 2 }, (_, i) => addDays(today, i));
  const color = (code: string) => (code === OFF ? "text-slate-400" : COLORS[Math.max(0, shiftTypes.findIndex((t) => t.code === code)) % COLORS.length]);
  const suggestion = suggestedOffsets(s.rotationPattern.length, teams.length + 1).at(-1);
  const neededTeams = (() => {
    const working = s.rotationPattern.filter((c) => c !== OFF).length;
    return working ? Math.round((shiftTypes.length * s.rotationPattern.length) / working) : 0;
  })();

  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Shift teams & rotation" subtitle="Every team follows the same cycle, shifted by its offset. Generate the roster for a period to publish it." />

      <div className="grid gap-4 lg:grid-cols-2">
        <form action={saveRotationAction} className="card space-y-3">
          <div className="card-title">Rotation cycle</div>
          <div>
            <label className="label">Pattern (shift codes {shiftTypes.map((t) => t.code).join(", ")} or OFF, in order)</label>
            <input className="input font-mono" name="pattern" defaultValue={s.rotationPattern.join(" ")} required />
          </div>
          <div>
            <label className="label">Cycle start (a team with offset 0 is on day 1 of the pattern)</label>
            <input className="input sm:w-52" type="date" name="anchor" defaultValue={s.rotationAnchorDate} required />
          </div>
          <p className="muted">{s.rotationPattern.length}-day cycle, {s.rotationPattern.filter((c) => c !== OFF).length} working days. Covering {shiftTypes.length} shifts every day needs <b>{neededTeams} teams</b>.</p>
          <button className="btn">Save rotation</button>
        </form>

        <div className="card">
          <div className="card-title">Coverage check</div>
          {problems.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-red-700">{problems.slice(0, 12).map((p) => <li key={p}>{p}</li>)}</ul>
          ) : (
            <p className="text-sm text-green-700">✓ Every shift is covered by exactly one team on every day of the cycle.</p>
          )}
          {problems.length > 0 && teams.length > 0 && (
            <p className="muted mt-2">Tip: with {teams.length} team(s) on a {s.rotationPattern.length}-day cycle, use offsets {suggestedOffsets(s.rotationPattern.length, teams.length).join(", ")}.</p>
          )}
        </div>
      </div>

      <div className="card mt-4">
        <div className="card-title">Next {days.length} days</div>
        <table className="min-w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 bg-white px-2 py-1 text-left">Team</th>
              {days.map((d) => <th key={d.getTime()} className="px-1 py-1 text-center font-medium text-slate-500">{d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }).slice(0, 2)}<br />{d.getUTCDate()}</th>)}
            </tr>
          </thead>
          <tbody>
            {teams.map((t) => (
              <tr key={t.id}>
                <td className="sticky left-0 whitespace-nowrap bg-white px-2 py-1 font-medium">{t.name}</td>
                {days.map((d) => { const c = rotationCode(s.rotationPattern, anchor, t.offsetDays, d); return <td key={d.getTime()} className="px-0.5 py-0.5 text-center"><div className={`rounded px-1 ${color(c)}`}>{c === OFF ? "–" : c}</div></td>; })}
              </tr>
            ))}
          </tbody>
        </table>
        {!teams.length && <Empty>No teams yet.</Empty>}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {teams.map((t) => (
          <div key={t.id} className="card">
            <form action={saveTeamAction} className="mb-3 flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={t.id} />
              <div className="flex-1"><label className="label">Team name</label><input className="input" name="name" defaultValue={t.name} required /></div>
              <div><label className="label">Offset (days)</label><input className="input sm:w-24" type="number" min={0} max={41} name="offsetDays" defaultValue={t.offsetDays} /></div>
              <button className="btn-secondary">Save</button>
            </form>
            <table className="tbl">
              <tbody>
                {t.members.map((m) => (
                  <tr key={m.id}>
                    <td className={m.category === "IN_CHARGE" ? "font-semibold" : ""}>{m.employee.name} <span className="text-xs text-slate-400">{m.employee.department.code}</span></td>
                    <td>{m.category === "IN_CHARGE" ? <Badge tone="blue">In-charge</Badge> : "Working"}</td>
                    <td className="text-right"><form action={removeTeamMemberAction}><input type="hidden" name="id" value={m.id} /><button className="btn-secondary btn-sm">Remove</button></form></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!t.members.length && <Empty>No members.</Empty>}
            <div className="mt-1 text-xs text-slate-500">
              {(() => {
                const ic = t.members.filter((m) => m.category === "IN_CHARGE").length;
                const w = t.members.length - ic;
                const short = shiftTypes.filter((st) => ic < st.requiredInCharge || w < st.requiredWorking);
                return short.length ? <span className="text-red-600">Below staffing requirement ({ic} in-charge, {w} working)</span> : <span>{ic} in-charge, {w} working — meets requirements</span>;
              })()}
            </div>
            {employees.length > 0 && (
              <form action={addTeamMemberAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                <input type="hidden" name="teamId" value={t.id} />
                <select name="employeeId" className="input flex-1">{employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.department.code})</option>)}</select>
                <select name="category" className="input sm:w-40"><option value="WORKING">{categoryLabel("WORKING")}</option><option value="IN_CHARGE">{categoryLabel("IN_CHARGE")}</option></select>
                <button className="btn">Add</button>
              </form>
            )}
            <form action={deleteTeamAction} className="mt-2 text-right"><input type="hidden" name="id" value={t.id} /><button className="text-xs text-red-600 hover:underline">Delete team</button></form>
          </div>
        ))}
        <form action={saveTeamAction} className="card flex flex-wrap items-end gap-2">
          <div className="w-full card-title">Add team</div>
          <div className="flex-1"><label className="label">Team name</label><input className="input" name="name" placeholder={`Team ${String.fromCharCode(65 + teams.length)}`} required /></div>
          <div><label className="label">Offset (days)</label><input className="input sm:w-24" type="number" min={0} max={41} name="offsetDays" defaultValue={suggestion} /></div>
          <button className="btn">Add team</button>
        </form>
      </div>

      <form action={generateRosterAction} className="card mt-4 flex flex-wrap items-end gap-2">
        <div className="w-full card-title">Generate / publish roster</div>
        <div><label className="label">From</label><input className="input" type="date" name="from" defaultValue={ymd(today)} required /></div>
        <div><label className="label">To</label><input className="input" type="date" name="to" defaultValue={ymd(addDays(today, 59))} required /></div>
        <button className="btn">Generate roster</button>
        <p className="muted w-full">Safe to re-run: days already rostered are left as they are. Slots blocked by approved leave, unavailability or the rest period are skipped and appear as shortages on the roster. Team members are notified.</p>
      </form>
    </div>
  );
}
