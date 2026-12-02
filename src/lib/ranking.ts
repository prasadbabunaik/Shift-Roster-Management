import type { PriorityRule } from "./settings";

export type CandidateStats = {
  id: string;
  empCode: string;
  name: string;
  departmentId: string;
  /** Replacement duties counted since the reference start date */
  dutyCount: number;
  /** End of the most recent counted replacement duty, or null if none */
  lastDutyAt: Date | null;
};

/**
 * Orders eligible + available candidates by the configured priority rules.
 *
 * With the default rules [LEAST_DUTIES, EARLIEST_LAST_DUTY] this implements the spec's sequence:
 *   1. no duty since reference date (count 0)  2. least duties  3. earliest last duty  last: most recent duty.
 * Ties are broken by employee code so the order is deterministic and auditable.
 */
export function rankCandidates(
  candidates: CandidateStats[],
  rules: PriorityRule[],
  ctx: { requesterDepartmentId?: string } = {},
): CandidateStats[] {
  const cmp: Record<PriorityRule, (a: CandidateStats, b: CandidateStats) => number> = {
    LEAST_DUTIES: (a, b) => a.dutyCount - b.dutyCount,
    EARLIEST_LAST_DUTY: (a, b) => (a.lastDutyAt?.getTime() ?? -Infinity) - (b.lastDutyAt?.getTime() ?? -Infinity) || 0,
    SAME_DEPARTMENT_FIRST: (a, b) =>
      Number(b.departmentId === ctx.requesterDepartmentId) - Number(a.departmentId === ctx.requesterDepartmentId),
  };
  return [...candidates].sort((a, b) => {
    for (const r of rules) {
      const d = cmp[r](a, b);
      if (d && !Number.isNaN(d)) return d;
    }
    return a.empCode.localeCompare(b.empCode);
  });
}
