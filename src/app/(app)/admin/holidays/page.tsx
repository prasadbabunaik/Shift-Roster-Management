import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fmtDate, WEEKDAYS } from "@/lib/time";
import { Flash, PageHeader } from "@/components/ui";
import { deleteHolidayAction, saveHolidayAction } from "../../../actions";

export default async function HolidaysPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser("ADMIN");
  const rows = await prisma.holiday.findMany({ orderBy: { date: "asc" } });
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Holiday calendar" subtitle="Public holidays are shown on the roster. Whether they block replacement availability is set in Rules & settings. Weekly offs are configured per employee." />
      <form action={saveHolidayAction} className="card mb-4 flex items-end gap-2">
        <div><label className="label">Date</label><input className="input" type="date" name="date" required /></div>
        <div className="flex-1"><label className="label">Name</label><input className="input" name="name" required /></div>
        <button className="btn">Add / update</button>
      </form>
      <div className="card">
        <table className="tbl">
          <thead><tr><th>Date</th><th>Day</th><th>Holiday</th><th></th></tr></thead>
          <tbody>{rows.map((h) => (
            <tr key={h.id}><td>{fmtDate(h.date)}</td><td>{WEEKDAYS[h.date.getUTCDay()]}</td><td>{h.name}</td>
              <td><form action={deleteHolidayAction}><input type="hidden" name="id" value={h.id} /><button className="btn-secondary btn-sm">Remove</button></form></td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
