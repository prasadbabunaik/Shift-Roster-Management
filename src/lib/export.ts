import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import type { Report } from "./reports";

export async function toXlsx(r: Report): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Shift Roster";
  const ws = wb.addWorksheet(r.title.slice(0, 31));
  ws.addRow([r.title]).font = { bold: true, size: 14 };
  ws.addRow([r.subtitle]).font = { italic: true, color: { argb: "FF555555" } };
  ws.addRow([]);
  const head = ws.addRow(r.columns);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E40AF" } }));
  for (const row of r.rows) ws.addRow(row);
  ws.columns.forEach((col, i) => {
    const max = Math.max(r.columns[i]?.length ?? 8, ...r.rows.slice(0, 500).map((x) => String(x[i] ?? "").length));
    col.width = Math.min(50, Math.max(8, max + 2));
  });
  ws.views = [{ state: "frozen", ySplit: 4 }];
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: r.columns.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function toPdf(r: Report): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 30 });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const org = process.env.NEXT_PUBLIC_ORG_NAME ?? "WRLDC";
    const width = doc.page.width - 60;
    const weights = r.columns.map((c, i) => Math.min(30, Math.max(c.length, ...r.rows.slice(0, 200).map((x) => String(x[i] ?? "").length), 4)));
    const total = weights.reduce((a, b) => a + b, 0);
    const widths = weights.map((w) => (w / total) * width);
    const fs = r.columns.length > 8 ? 7 : 8;

    const header = () => {
      doc.font("Helvetica-Bold").fontSize(fs);
      let x = 30;
      const y = doc.y;
      doc.rect(30, y - 2, width, fs + 6).fill("#1e40af");
      doc.fillColor("white");
      r.columns.forEach((c, i) => { doc.text(c, x + 2, y, { width: widths[i] - 4, lineBreak: false, ellipsis: true }); x += widths[i]; });
      doc.fillColor("black").font("Helvetica");
      doc.y = y + fs + 6;
    };

    doc.font("Helvetica-Bold").fontSize(14).text(`${org} — ${r.title}`);
    doc.font("Helvetica").fontSize(9).fillColor("#555").text(`${r.subtitle} · generated ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`);
    doc.fillColor("black").moveDown(0.6);
    header();
    doc.fontSize(fs);
    r.rows.forEach((row, ri) => {
      const h = Math.max(...row.map((v, i) => doc.heightOfString(String(v ?? ""), { width: widths[i] - 4 }))) + 4;
      if (doc.y + h > doc.page.height - 40) { doc.addPage(); header(); doc.fontSize(fs); }
      const y = doc.y;
      if (ri % 2) doc.rect(30, y - 1, width, h).fill("#f1f5f9").fillColor("black");
      let x = 30;
      row.forEach((v, i) => { doc.text(String(v ?? ""), x + 2, y + 1, { width: widths[i] - 4 }); x += widths[i]; });
      doc.y = y + h;
    });
    if (!r.rows.length) doc.text("No records.");
    doc.end();
  });
}
