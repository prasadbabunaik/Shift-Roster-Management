import { NextResponse, type NextRequest } from "next/server";
import { currentUser, hasRole } from "@/lib/auth";
import { REPORTS, defaultRange } from "@/lib/reports";
import { toPdf, toXlsx } from "@/lib/export";
import { audit } from "@/lib/audit";
import { dateOnly } from "@/lib/time";

export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const { key } = await params;
  const def = REPORTS[key];
  if (!def) return NextResponse.json({ error: "Unknown report" }, { status: 404 });
  if (key !== "roster" && !hasRole(u, "HOD", "SHIFT_INCHARGE")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const sp = req.nextUrl.searchParams;
  const d = defaultRange();
  let from: Date, to: Date;
  try {
    from = sp.get("from") ? dateOnly(sp.get("from")!) : d.from;
    to = sp.get("to") ? dateOnly(sp.get("to")!) : d.to;
  } catch {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }
  if (to.getTime() - from.getTime() > 400 * 86_400_000) return NextResponse.json({ error: "Range too large (max ~13 months)" }, { status: 400 });
  const report = await def.run({ from, to, dept: sp.get("dept") || undefined });
  const format = sp.get("format") === "pdf" ? "pdf" : "xlsx";
  const body = format === "pdf" ? await toPdf(report) : await toXlsx(report);
  await audit({ entity: "Report", entityId: key, action: "EXPORTED", actor: { id: u.id, name: u.name }, remarks: `${format.toUpperCase()} ${sp.get("from") ?? ""}..${sp.get("to") ?? ""}` });
  const name = `${key}-${from.toISOString().slice(0, 10)}_${to.toISOString().slice(0, 10)}.${format}`;
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "content-type": format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${name}"`,
    },
  });
}
