import { requireUser } from "@/lib/auth";
import { getSettings, PRIORITY_RULES } from "@/lib/settings";
import { Flash, PageHeader } from "@/components/ui";
import { saveSettingsAction } from "../../../actions";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser("ADMIN");
  const s = await getSettings();
  const ruleOpts = Object.entries(PRIORITY_RULES);
  return (
    <div className="max-w-3xl">
      <Flash sp={sp} />
      <PageHeader title="Rules & settings" subtitle="All changes are recorded in the audit trail and apply to subsequent replacement searches." />
      <form action={saveSettingsAction} className="space-y-4">
        <div className="card space-y-3">
          <div className="card-title">Replacement priority</div>
          <div><label className="label">Shift history reference start date</label>
            <input className="input w-52" type="date" name="referenceStartDate" defaultValue={s.referenceStartDate} required />
            <p className="muted mt-1">Only replacement duties on or after this date count towards fairness statistics.</p></div>
          {[1, 2, 3].map((i) => (
            <div key={i}><label className="label">Priority rule {i}{i > 1 ? " (optional)" : ""}</label>
              <select className="input" name={`rule${i}`} defaultValue={s.priorityRules[i - 1] ?? ""}>
                {i > 1 && <option value="">— none —</option>}
                {ruleOpts.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select></div>
          ))}
          <p className="muted">Eligibility for the category and availability are always mandatory. Remaining ties are broken by employee code. Employees rejected for a shift are excluded from later iterations for that shift.</p>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="countScheduledDuties" defaultChecked={s.countScheduledDuties} className="mt-1" />
            <span>Count approved-but-not-yet-performed replacement duties in the ranking.<br /><span className="text-slate-500">Recommended. If off (strict “completed only”), the same employee can be proposed repeatedly for several upcoming shifts before their first one is completed.</span></span></label>
        </div>

        <div className="card space-y-3">
          <div className="card-title">Availability</div>
          <div><label className="label">Minimum rest period between shifts (hours)</label><input className="input w-32" type="number" step="0.5" name="restPeriodHours" defaultValue={s.restPeriodHours} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="weeklyOffBlocksAvailability" defaultChecked={s.weeklyOffBlocksAvailability} /> Employees are unavailable on their fixed weekly off</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="holidaysBlockAvailability" defaultChecked={s.holidaysBlockAvailability} /> Nobody is available for replacement on public holidays (not typical for 24×7 operations)</label>
        </div>

        <div className="card space-y-3">
          <div className="card-title">Approvals</div>
          <div><label className="label">Approving HoD for a replacement</label>
            <select className="input" name="approverMode" defaultValue={s.approverMode}>
              <option value="CANDIDATE_HOD">HoD of the proposed replacement employee (releases their staff)</option>
              <option value="REQUESTER_HOD">HoD of the employee being replaced</option>
            </select></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Reminder after (hours)</label><input className="input" type="number" name="approvalReminderHours" defaultValue={s.approvalReminderHours} /></div>
            <div><label className="label">Escalate after (hours)</label><input className="input" type="number" name="approvalEscalationHours" defaultValue={s.approvalEscalationHours} /></div>
          </div>
          <div><label className="label">Upcoming shift reminder (hours before start)</label><input className="input w-32" type="number" name="shiftReminderHours" defaultValue={s.shiftReminderHours} /></div>
        </div>
        <button className="btn">Save configuration</button>
      </form>
    </div>
  );
}
