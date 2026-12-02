import type { ShiftCategory } from "@prisma/client";
import { prisma } from "./db";
import { audit } from "./audit";
import { notify } from "./notify";
import { getSettings } from "./settings";
import { conflictsFor } from "./availability";
import { addDays, dateOnly, fmtDate, shiftInterval } from "./time";
import { UserError } from "./errors";
import type { Actor } from "./replacement";

export const OFF = "OFF";

const dayIndex = (anchor: Date, d: Date) => Math.round((d.getTime() - anchor.getTime()) / 86_400_000);

/** Shift code (or OFF) for a team on a date. A team with offset k starts the pattern k days after the anchor. */
export function rotationCode(pattern: string[], anchor: Date, offsetDays: number, date: Date): string {
  const n = pattern.length;
  return pattern[(((dayIndex(anchor, date) - offsetDays) % n) + n) % n];
}

export function parsePattern(text: string): string[] {
  return text.toUpperCase().split(/[\s,]+/).filter(Boolean);
}

/**
 * Checks that, across one full cycle, every active shift is covered by exactly one team each day.
 * Returns human-readable problems (empty = consistent).
 */
export function checkCoverage(pattern: string[], offsets: { name: string; offsetDays: number }[], shiftCodes: string[]) {
  const problems: string[] = [];
  const anchor = dateOnly("2000-01-01");
  for (let i = 0; i < pattern.length; i++) {
    const d = addDays(anchor, i);
    const on = new Map<string, string[]>();
    for (const t of offsets) {
      const c = rotationCode(pattern, anchor, t.offsetDays, d);
      if (c !== OFF) on.set(c, [...(on.get(c) ?? []), t.name]);
    }
    for (const code of shiftCodes) {
      const teams = on.get(code) ?? [];
      if (teams.length === 0) problems.push(`Cycle day ${i + 1}: no team on ${code}`);
      if (teams.length > 1) problems.push(`Cycle day ${i + 1}: ${teams.join(" & ")} both on ${code}`);
    }
  }
  return [...new Set(problems)];
}

/** Suggested offsets that give full coverage: teams spaced pattern-length / team-count days apart. */
export function suggestedOffsets(patternLength: number, teamCount: number) {
  return Array.from({ length: teamCount }, (_, i) => Math.round((i * patternLength) / teamCount));
}

/**
 * Generates base roster assignments for all teams over [from, to] following the rotation.
 * Existing assignments, approved leave, unavailability and rest-period conflicts are skipped and reported
 * (a skipped slot shows as a staffing shortage on the roster).
 */
export async function generateRoster(fromStr: string, toStr: string, actor: Actor) {
  const from = dateOnly(fromStr);
  const to = dateOnly(toStr);
  if (to < from) throw new UserError("End date must be on or after start date.");
  if (dayIndex(from, to) > 400) throw new UserError("Generate at most ~13 months at a time.");
  const s = await getSettings();
  const pattern = s.rotationPattern;
  const anchor = dateOnly(s.rotationAnchorDate);
  const [teams, shiftTypes] = await Promise.all([
    prisma.shiftTeam.findMany({ include: { members: { include: { employee: true } } }, orderBy: { offsetDays: "asc" } }),
    prisma.shiftType.findMany({ where: { active: true } }),
  ]);
  if (!teams.length) throw new UserError("No shift teams defined.");
  const byCode = new Map(shiftTypes.map((t) => [t.code, t]));
  const unknown = pattern.filter((c) => c !== OFF && !byCode.has(c));
  if (unknown.length) throw new UserError(`Rotation pattern uses unknown shift code(s): ${[...new Set(unknown)].join(", ")}`);

  let created = 0;
  const skipped: string[] = [];
  const touched = new Set<string>();
  for (let d = from; d <= to; d = addDays(d, 1)) {
    for (const team of teams) {
      const code = rotationCode(pattern, anchor, team.offsetDays, d);
      if (code === OFF) continue;
      const st = byCode.get(code)!;
      const iv = shiftInterval(d, st.startTime, st.endTime);
      for (const m of team.members) {
        if (!m.employee.active) continue;
        const existing = await prisma.shiftAssignment.findFirst({
          where: { employeeId: m.employeeId, date: d, shiftTypeId: st.id, status: { in: ["ACTIVE", "REPLACED"] } },
        });
        if (existing) continue; // already generated / manually rostered — idempotent
        const problems = await conflictsFor(m.employeeId, { date: d, startsAt: iv.startsAt, endsAt: iv.endsAt, category: m.category }, s);
        if (problems.length) {
          skipped.push(`${fmtDate(d)} ${code} ${m.employee.name}: ${problems[0]}`);
          continue;
        }
        await prisma.shiftAssignment.create({
          data: { date: d, shiftTypeId: st.id, employeeId: m.employeeId, category: m.category as ShiftCategory, ...iv, createdById: actor.id },
        });
        touched.add(m.employeeId);
        created++;
      }
    }
  }
  await audit({
    entity: "Roster",
    entityId: `${fromStr}..${toStr}`,
    action: "GENERATED_FROM_ROTATION",
    actor,
    remarks: `Pattern ${pattern.join(" ")}; ${created} assignment(s) created, ${skipped.length} skipped.`,
    data: { skipped: skipped.slice(0, 500) },
  });
  if (touched.size) {
    await notify([...touched], {
      kind: "ROSTER_CHANGED",
      title: "Shift roster published",
      body: `Your shifts from ${fmtDate(from)} to ${fmtDate(to)} have been published.`,
      link: "/roster?view=month&mine=1",
    });
  }
  return { created, skipped };
}
