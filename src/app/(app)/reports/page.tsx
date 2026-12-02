import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { REPORTS, defaultRange } from "@/lib/reports";
import { dateOnly, ymd } from "@/lib/time";
import { Empty, PageHeader } from "@/components/ui";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser("HOD", "SHIFT_INCHARGE");
  const key = sp.r && REPORTS[sp.r] ? sp.r : "duty-ledger";
  const d = defaultRange();
  let from = d.from, to = d.to;
  try { if (sp.from) from = dateOnly(sp.from); if (sp.to) to = dateOnly(sp.to); } catch { /* keep defaults */ }
  const depts = await prisma.department.findMany({ orderBy: { name: "asc" } });
  const report = await REPORTS[key].run({ from, to, dept: sp.dept || undefined });
  const qs = new URLSearchParams({ from: ymd(from), to: ymd(to), ...(sp.dept ? { dept: sp.dept } : {}) });
  return (
    <div>
      <PageHeader title="Reports" subtitle={REPORTS[key].description}
        actions={<>
          <a className="btn-secondary" href={`/api/reports/${key}?${qs}&format=xlsx`}>Export Excel</a>
          <a className="btn-secondary" href={`/api/reports/${key}?${qs}&format=pdf`}>Export PDF</a>
        </>} />
      <form className="card mb-4 flex flex-wrap items-end gap-2" action="/reports">
        <div><label className="label">Report</label>
          <select name="r" defaultValue={key} className="input w-72">{Object.entries(REPORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div><label className="label">From</label><input className="input" type="date" name="from" defaultValue={ymd(from)} /></div>
        <div><label className="label">To</label><input className="input" type="date" name="to" defaultValue={ymd(to)} /></div>
        <div><label className="label">Department</label>
          <select name="dept" defaultValue={sp.dept ?? ""} className="input w-56"><option value="">All</option>{depts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
        <button className="btn">Run</button>
      </form>
      <div className="card overflow-x-auto">
        <div className="mb-2 font-semibold">{report.title}</div>
        <div className="muted mb-3">{report.subtitle}</div>
        {report.rows.length ? (
          <table className="tbl">
            <thead><tr>{report.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{report.rows.slice(0, 1000).map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
          </table>
        ) : <Empty>No records for this period.</Empty>}
        {report.rows.length > 1000 && <p className="muted mt-2">Showing first 1000 of {report.rows.length} rows — export for the full data.</p>}
      </div>
    </div>
  );
}
