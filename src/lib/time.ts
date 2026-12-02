/**
 * All operational times are Indian Standard Time (UTC+05:30, no DST).
 * Date-only values (@db.Date) are represented as JS Dates at 00:00 UTC.
 */
export const IST_OFFSET_MIN = 330;
const DAY_MS = 86_400_000;

export function dateOnly(s: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`Invalid date: ${s}`);
  return new Date(`${s}T00:00:00Z`);
}

export function ymd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY_MS);
}

/** Today's date (IST) as a date-only value. */
export function todayIST(now = new Date()): Date {
  return dateOnly(new Date(now.getTime() + IST_OFFSET_MIN * 60_000).toISOString().slice(0, 10));
}

function minutes(hhmm: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) throw new Error(`Invalid time: ${hhmm}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Absolute [start, end) instants for a shift on a given IST date. Shifts ending at/before their start cross midnight. */
export function shiftInterval(date: Date, startTime: string, endTime: string) {
  const s = minutes(startTime);
  let e = minutes(endTime);
  if (e <= s) e += 24 * 60;
  const base = date.getTime() - IST_OFFSET_MIN * 60_000;
  return { startsAt: new Date(base + s * 60_000), endsAt: new Date(base + e * 60_000) };
}

/** Interval covering whole IST days [from 00:00, to+1 00:00). */
export function dayRangeInterval(from: Date, to: Date) {
  const base = -IST_OFFSET_MIN * 60_000;
  return { start: new Date(from.getTime() + base), end: new Date(addDays(to, 1).getTime() + base) };
}

/** Parse an <input type="datetime-local"> value entered in IST. */
export function parseLocalDateTime(s: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) throw new Error(`Invalid date-time: ${s}`);
  return new Date(`${s}:00+05:30`);
}

export function fmtDateTime(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}

export function fmtDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleDateString("en-IN", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" });
}

export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
