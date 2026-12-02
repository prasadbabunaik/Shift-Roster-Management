import type { ShiftCategory } from "@prisma/client";
import { prisma } from "./db";
import type { Settings } from "./settings";
import { dateOnly, dayRangeInterval, overlaps, WEEKDAYS } from "./time";
import type { CandidateStats } from "./ranking";

export type Slot = {
  date: Date;
  startsAt: Date;
  endsAt: Date;
  category: ShiftCategory;
};

export type Evaluation = CandidateStats & {
  departmentName: string;
  available: boolean;
  reasons: string[];
};

const UNAVAILABILITY_LABEL: Record<string, string> = {
  MEETING: "Scheduled meeting",
  TRAINING: "Training programme",
  OFFICIAL_ASSIGNMENT: "Official assignment",
  PERSONAL: "Personal commitment",
  COMP_OFF: "Compensatory off",
  WEEKLY_OFF: "Weekly off",
  OTHER: "Unavailable",
};

/**
 * Evaluates every active employee eligible for the slot's category and reports whether they are
 * available, with the reasons when not. Also returns fairness statistics used for ranking.
 *
 * Mandatory checks (spec §4, §7): eligibility, approved leave, meetings/training/official/personal
 * commitments, comp-offs, existing shift assignments, minimum rest period, weekly off, holidays
 * (configurable), and candidates already proposed for an overlapping shift.
 */
export async function evaluateCandidates(
  slot: Slot,
  settings: Settings,
  opts: { excludeIds?: string[]; ignoreAttemptRequestId?: string; onlyIds?: string[]; now?: Date } = {},
): Promise<Evaluation[]> {
  const now = opts.now ?? new Date();
  const eligibility = slot.category === "IN_CHARGE" ? { eligibleInCharge: true } : { eligibleWorking: true };
  const employees = await prisma.employee.findMany({
    where: {
      active: true,
      ...eligibility,
      id: { ...(opts.onlyIds ? { in: opts.onlyIds } : {}), ...(opts.excludeIds?.length ? { notIn: opts.excludeIds } : {}) },
    },
    include: { department: true },
    orderBy: { empCode: "asc" },
  });
  if (!employees.length) return [];
  const ids = employees.map((e) => e.id);
  const restMs = settings.restPeriodHours * 3_600_000;
  const windowStart = new Date(slot.startsAt.getTime() - restMs);
  const windowEnd = new Date(slot.endsAt.getTime() + restMs);
  const leaveWindowFrom = new Date(slot.startsAt.getTime() - 2 * 86_400_000);
  const refDate = dateOnly(settings.referenceStartDate);

  const [leaves, unavail, shifts, pendingAttempts, holiday, duties, openProposals] = await Promise.all([
    prisma.leaveRequest.findMany({
      where: { employeeId: { in: ids }, status: "APPROVED", endDate: { gte: leaveWindowFrom }, startDate: { lte: slot.endsAt } },
    }),
    prisma.unavailability.findMany({
      where: { employeeId: { in: ids }, start: { lt: slot.endsAt }, end: { gt: slot.startsAt } },
    }),
    prisma.shiftAssignment.findMany({
      where: { employeeId: { in: ids }, status: "ACTIVE", startsAt: { lt: windowEnd }, endsAt: { gt: windowStart } },
      include: { shiftType: true },
    }),
    prisma.replacementAttempt.findMany({
      where: {
        candidateId: { in: ids },
        status: "PENDING",
        ...(opts.ignoreAttemptRequestId ? { requestId: { not: opts.ignoreAttemptRequestId } } : {}),
        request: { assignment: { startsAt: { lt: windowEnd }, endsAt: { gt: windowStart } } },
      },
      include: { request: { include: { assignment: true } } },
    }),
    settings.holidaysBlockAvailability ? prisma.holiday.findUnique({ where: { date: slot.date } }) : null,
    prisma.shiftAssignment.findMany({
      where: {
        employeeId: { in: ids },
        isReplacement: true,
        status: "ACTIVE",
        startsAt: { gte: dayRangeInterval(refDate, refDate).start },
        ...(settings.countScheduledDuties ? {} : { endsAt: { lte: now } }),
      },
      select: { employeeId: true, endsAt: true },
    }),
    // Open proposals on other requests count as tentative load, so simultaneous requests are spread fairly.
    settings.countScheduledDuties
      ? prisma.replacementAttempt.groupBy({
          by: ["candidateId"],
          where: { candidateId: { in: ids }, status: "PENDING", ...(opts.ignoreAttemptRequestId ? { requestId: { not: opts.ignoreAttemptRequestId } } : {}) },
          _count: { _all: true },
        })
      : Promise.resolve([] as { candidateId: string; _count: { _all: number } }[]),
  ]);

  const dow = slot.date.getUTCDay();
  return employees.map((e) => {
    const reasons: string[] = [];
    for (const l of leaves.filter((x) => x.employeeId === e.id)) {
      const iv = dayRangeInterval(l.startDate, l.endDate);
      if (overlaps(iv.start, iv.end, slot.startsAt, slot.endsAt)) reasons.push(`On approved leave (${l.leaveType})`);
    }
    for (const u of unavail.filter((x) => x.employeeId === e.id)) {
      reasons.push(`${UNAVAILABILITY_LABEL[u.type] ?? u.type}${u.note ? `: ${u.note}` : ""}`);
    }
    for (const s of shifts.filter((x) => x.employeeId === e.id)) {
      if (overlaps(s.startsAt, s.endsAt, slot.startsAt, slot.endsAt)) reasons.push(`Already assigned to ${s.shiftType.name} shift`);
      else reasons.push(`Rest period: ${s.shiftType.name} shift within ${settings.restPeriodHours}h`);
    }
    for (const p of pendingAttempts.filter((x) => x.candidateId === e.id)) {
      const a = p.request.assignment;
      if (overlaps(a.startsAt, a.endsAt, windowStart, windowEnd)) reasons.push("Already proposed for another overlapping replacement");
    }
    if (settings.weeklyOffBlocksAvailability && e.weeklyOff === dow) reasons.push(`Weekly off (${WEEKDAYS[dow]})`);
    if (holiday) reasons.push(`Public holiday: ${holiday.name}`);

    const mine = duties.filter((d) => d.employeeId === e.id);
    const lastDutyAt = mine.reduce<Date | null>((m, d) => (!m || d.endsAt > m ? d.endsAt : m), null);
    return {
      id: e.id,
      empCode: e.empCode,
      name: e.name,
      departmentId: e.departmentId,
      departmentName: e.department.name,
      dutyCount: mine.length + (openProposals.find((o) => o.candidateId === e.id)?._count._all ?? 0),
      lastDutyAt,
      available: reasons.length === 0,
      reasons: [...new Set(reasons)],
    };
  });
}

/** Checks a single employee for conflicts with a prospective assignment (roster validation). */
export async function conflictsFor(employeeId: string, slot: Slot, settings: Settings, ignoreAssignmentId?: string) {
  const restMs = settings.restPeriodHours * 3_600_000;
  const shifts = await prisma.shiftAssignment.findMany({
    where: {
      employeeId,
      status: "ACTIVE",
      ...(ignoreAssignmentId ? { id: { not: ignoreAssignmentId } } : {}),
      startsAt: { lt: new Date(slot.endsAt.getTime() + restMs) },
      endsAt: { gt: new Date(slot.startsAt.getTime() - restMs) },
    },
    include: { shiftType: true },
  });
  const reasons = shifts.map((s) =>
    overlaps(s.startsAt, s.endsAt, slot.startsAt, slot.endsAt)
      ? `Overlaps existing ${s.shiftType.name} shift`
      : `Violates ${settings.restPeriodHours}h rest period (${s.shiftType.name} shift)`,
  );
  const leave = await prisma.leaveRequest.findFirst({
    where: { employeeId, status: "APPROVED", startDate: { lte: slot.date }, endDate: { gte: slot.date } },
  });
  if (leave) reasons.push("Employee is on approved leave");
  const u = await prisma.unavailability.findFirst({ where: { employeeId, start: { lt: slot.endsAt }, end: { gt: slot.startsAt } } });
  if (u) reasons.push(`Employee marked unavailable (${UNAVAILABILITY_LABEL[u.type] ?? u.type})`);
  return reasons;
}
