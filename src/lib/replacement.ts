import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { audit } from "./audit";
import { notify, usersWithRole } from "./notify";
import { getSettings } from "./settings";
import { evaluateCandidates, type Evaluation } from "./availability";
import { rankCandidates } from "./ranking";
import { resolveApprover, resolveEscalation } from "./approver";
import { fmtDate } from "./time";
import { UserError } from "./errors";

export type Actor = { id: string; name: string; roles?: string[] };

const isAdmin = (a: Actor) => !!a.roles?.includes("ADMIN");

async function loadRequest(id: string) {
  return prisma.replacementRequest.findUnique({
    where: { id },
    include: {
      assignment: { include: { shiftType: true, employee: true } },
      requestedBy: true,
      attempts: { orderBy: { iteration: "asc" } },
    },
  });
}

function describe(r: NonNullable<Awaited<ReturnType<typeof loadRequest>>>) {
  const a = r.assignment;
  return `${a.shiftType.name} shift (${a.shiftType.startTime}–${a.shiftType.endTime}) on ${fmtDate(a.date)} — ${a.category === "IN_CHARGE" ? "Shift In-charge" : "Working level"}`;
}

/** Raises a replacement request for a rostered shift and immediately proposes the top-ranked candidate. */
export async function createReplacementRequest(input: {
  assignmentId: string;
  reason: string;
  actor: Actor;
  leaveRequestId?: string;
}) {
  const a = await prisma.shiftAssignment.findUnique({ where: { id: input.assignmentId }, include: { shiftType: true } });
  if (!a || a.status !== "ACTIVE") throw new UserError("Shift assignment not found or no longer active.");
  if (a.employeeId !== input.actor.id && !isAdmin(input.actor) && !input.leaveRequestId)
    throw new UserError("You can only request replacement for your own shifts.");
  if (a.startsAt <= new Date()) throw new UserError("This shift has already started.");
  const open = await prisma.replacementRequest.findFirst({ where: { assignmentId: a.id, status: "PENDING_APPROVAL" } });
  if (open) return open.id;
  if (!input.reason.trim()) throw new UserError("A reason is required.");

  const req = await prisma.replacementRequest.create({
    data: {
      assignmentId: a.id,
      category: a.category,
      requestedById: a.employeeId,
      leaveRequestId: input.leaveRequestId,
      reason: input.reason.trim(),
    },
  });
  await audit({
    entity: "ReplacementRequest",
    entityId: req.id,
    action: "CREATED",
    actor: input.actor,
    newStatus: "PENDING_APPROVAL",
    remarks: input.reason,
  });
  await notify([...(await usersWithRole("SHIFT_INCHARGE")), a.employeeId], {
    kind: "REPLACEMENT_REQUESTED",
    title: "Shift replacement requested",
    body: `Replacement requested for ${a.shiftType.name} shift on ${fmtDate(a.date)}. Reason: ${input.reason}`,
    link: `/replacements/${req.id}`,
  });
  await proposeNext(req.id, input.actor);
  return req.id;
}

/**
 * Picks the next candidate by priority (excluding everyone already rejected/withdrawn for this shift)
 * and opens a fresh HoD approval. Marks the request EXHAUSTED when nobody is left.
 * Serialised per request with a Postgres advisory lock so concurrent decisions cannot double-propose.
 */
export async function proposeNext(requestId: string, actor: Actor | null) {
  const settings = await getSettings();
  const outcome = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${requestId}))`;
      const r = await tx.replacementRequest.findUnique({
        where: { id: requestId },
        include: { assignment: true, requestedBy: true, attempts: true },
      });
      if (!r || r.status !== "PENDING_APPROVAL") return null;
      if (r.attempts.some((x) => x.status === "PENDING")) return null;

      const excluded = [r.assignment.employeeId, ...r.attempts.map((x) => x.candidateId)];
      const evals = await evaluateCandidates(r.assignment, settings, { excludeIds: excluded, ignoreAttemptRequestId: r.id });
      const ranked = rankCandidates(
        evals.filter((e) => e.available),
        settings.priorityRules,
        { requesterDepartmentId: r.requestedBy.departmentId },
      ) as Evaluation[];
      const snapshot = buildSnapshot(ranked, evals, settings.priorityRules);

      if (!ranked.length) {
        await tx.replacementRequest.update({ where: { id: r.id }, data: { status: "EXHAUSTED", closedAt: new Date() } });
        await audit(
          {
            entity: "ReplacementRequest",
            entityId: r.id,
            action: "EXHAUSTED",
            actor,
            previousStatus: "PENDING_APPROVAL",
            newStatus: "EXHAUSTED",
            remarks: `No eligible and available employee left after ${r.attempts.length} attempt(s).`,
            data: snapshot,
          },
          tx,
        );
        return { kind: "exhausted" as const, r };
      }

      const pick = ranked[0];
      const approverId = await resolveApprover(
        settings.approverMode === "REQUESTER_HOD" ? r.requestedBy.departmentId : pick.departmentId,
        pick.id,
      );
      const attempt = await tx.replacementAttempt.create({
        data: {
          requestId: r.id,
          iteration: r.attempts.length + 1,
          candidateId: pick.id,
          approverId,
          rankingSnapshot: snapshot,
        },
      });
      await audit(
        {
          entity: "ReplacementRequest",
          entityId: r.id,
          action: "CANDIDATE_PROPOSED",
          actor,
          subjectName: pick.name,
          newStatus: "PENDING",
          remarks: `Iteration ${attempt.iteration}: ${pick.name} (${pick.empCode}) — ${pick.dutyCount} duties since reference date; awaiting approval.`,
          data: { attemptId: attempt.id, approverId, candidateId: pick.id },
        },
        tx,
      );
      return { kind: "proposed" as const, r, pick, approverId };
    },
    { timeout: 30_000 },
  );

  if (!outcome) return;
  const full = (await loadRequest(requestId))!;
  const what = describe(full);
  const link = `/replacements/${requestId}`;
  if (outcome.kind === "exhausted") {
    await notify(
      [full.requestedById, ...(await usersWithRole("SHIFT_INCHARGE")), ...(await usersWithRole("ADMIN"))],
      {
        kind: "NO_REPLACEMENT_AVAILABLE",
        title: "No eligible replacement available",
        body: `All eligible alternatives are exhausted for ${what}. The shift is VACANT and needs manual action.`,
        link,
      },
    );
    return;
  }
  await notify([outcome.approverId], {
    kind: "APPROVAL_PENDING",
    title: "Replacement approval pending",
    body: `${outcome.pick.name} is proposed to replace ${full.assignment.employee.name} for ${what}.`,
    link,
  });
  await notify([outcome.pick.id], {
    kind: "REPLACEMENT_PROPOSED",
    title: "You have been proposed as a shift replacement",
    body: `You are proposed for ${what}, pending HoD approval.`,
    link,
  });
  await notify([full.requestedById], {
    kind: "REPLACEMENT_PROPOSED",
    title: "Replacement candidate proposed",
    body: `${outcome.pick.name} has been proposed for ${what}; awaiting approval.`,
    link,
  });
}

function buildSnapshot(ranked: Evaluation[], all: Evaluation[], rules: string[]): Prisma.InputJsonValue {
  return {
    rules,
    generatedAt: new Date().toISOString(),
    ranked: ranked.slice(0, 50).map((e, i) => ({
      rank: i + 1,
      id: e.id,
      empCode: e.empCode,
      name: e.name,
      department: e.departmentName,
      dutyCount: e.dutyCount,
      lastDutyAt: e.lastDutyAt?.toISOString() ?? null,
    })),
    unavailable: all
      .filter((e) => !e.available)
      .slice(0, 100)
      .map((e) => ({ id: e.id, empCode: e.empCode, name: e.name, department: e.departmentName, reasons: e.reasons })),
  };
}

/** HoD (or delegate/admin) decision on the currently proposed candidate. */
export async function decideAttempt(input: { attemptId: string; approve: boolean; remarks: string; actor: Actor }) {
  const at = await prisma.replacementAttempt.findUnique({
    where: { id: input.attemptId },
    include: { candidate: true, request: { include: { assignment: { include: { shiftType: true, employee: true } } } } },
  });
  if (!at) throw new UserError("Approval request not found.");
  if (at.status !== "PENDING") throw new UserError("This approval has already been decided.");
  if (at.approverId !== input.actor.id && !isAdmin(input.actor))
    throw new UserError("You are not the approving authority for this request.");
  const remarks = input.remarks.trim();
  const reqId = at.requestId;

  if (!input.approve) {
    if (!remarks) throw new UserError("Remarks are mandatory when rejecting.");
    const { count } = await prisma.replacementAttempt.updateMany({
      where: { id: at.id, status: "PENDING" },
      data: { status: "REJECTED", remarks, decidedAt: new Date() },
    });
    if (!count) throw new UserError("This approval has already been decided.");
    await audit({
      entity: "ReplacementRequest",
      entityId: reqId,
      action: "CANDIDATE_REJECTED",
      actor: input.actor,
      subjectName: at.candidate.name,
      previousStatus: "PENDING",
      newStatus: "REJECTED",
      remarks,
    });
    await notify([at.request.requestedById, at.candidateId], {
      kind: "REPLACEMENT_REJECTED",
      title: "Proposed replacement rejected",
      body: `${at.candidate.name} was not approved for the ${at.request.assignment.shiftType.name} shift on ${fmtDate(at.request.assignment.date)}. The next eligible employee is being considered.`,
      link: `/replacements/${reqId}`,
    });
    await proposeNext(reqId, input.actor);
    return { outcome: "rejected" as const };
  }

  // Re-verify availability at decision time; circumstances may have changed since the proposal.
  const settings = await getSettings();
  const [check] = await evaluateCandidates(at.request.assignment, settings, {
    onlyIds: [at.candidateId],
    ignoreAttemptRequestId: reqId,
  });
  if (!check || !check.available) {
    await prisma.replacementAttempt.updateMany({
      where: { id: at.id, status: "PENDING" },
      data: { status: "WITHDRAWN", remarks: `No longer available: ${check?.reasons.join("; ") ?? "not eligible"}`, decidedAt: new Date() },
    });
    await audit({
      entity: "ReplacementRequest",
      entityId: reqId,
      action: "CANDIDATE_WITHDRAWN",
      actor: input.actor,
      subjectName: at.candidate.name,
      previousStatus: "PENDING",
      newStatus: "WITHDRAWN",
      remarks: check?.reasons.join("; ") ?? "No longer eligible",
    });
    await proposeNext(reqId, input.actor);
    throw new UserError(
      `${at.candidate.name} is no longer available (${check?.reasons.join("; ") ?? "not eligible"}). The next eligible employee has been proposed.`,
    );
  }

  const a = at.request.assignment;
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.replacementAttempt.updateMany({
      where: { id: at.id, status: "PENDING" },
      data: { status: "APPROVED", remarks: remarks || null, decidedAt: new Date() },
    });
    if (!count) throw new UserError("This approval has already been decided.");
    const orig = await tx.shiftAssignment.updateMany({ where: { id: a.id, status: "ACTIVE" }, data: { status: "REPLACED" } });
    if (!orig.count) throw new UserError("The original shift assignment is no longer active.");
    const created = await tx.shiftAssignment.create({
      data: {
        date: a.date,
        shiftTypeId: a.shiftTypeId,
        employeeId: at.candidateId,
        category: a.category,
        startsAt: a.startsAt,
        endsAt: a.endsAt,
        isReplacement: true,
        originalEmployeeId: a.employeeId,
        createdById: input.actor.id,
      },
    });
    await tx.replacementRequest.update({
      where: { id: reqId },
      data: { status: "APPROVED", resultAssignmentId: created.id, closedAt: new Date() },
    });
    await audit(
      {
        entity: "ReplacementRequest",
        entityId: reqId,
        action: "APPROVED",
        actor: input.actor,
        subjectName: at.candidate.name,
        previousStatus: "PENDING_APPROVAL",
        newStatus: "APPROVED",
        remarks: remarks || null,
      },
      tx,
    );
    await audit(
      {
        entity: "ShiftAssignment",
        entityId: a.id,
        action: "REPLACED",
        actor: input.actor,
        subjectName: a.employee.name,
        previousStatus: "ACTIVE",
        newStatus: "REPLACED",
        remarks: `Replaced by ${at.candidate.name} (assignment ${created.id})`,
      },
      tx,
    );
  });

  const what = `${a.shiftType.name} shift on ${fmtDate(a.date)}`;
  await notify([at.request.requestedById, a.employeeId, at.candidateId], {
    kind: "REPLACEMENT_APPROVED",
    title: "Shift replacement approved",
    body: `${at.candidate.name} will perform the ${what} in place of ${a.employee.name}.`,
    link: `/replacements/${reqId}`,
  });
  await notify(await usersWithRole("SHIFT_INCHARGE"), {
    kind: "ROSTER_CHANGED",
    title: "Shift roster revised",
    body: `${what}: ${a.employee.name} → ${at.candidate.name}.`,
    link: `/roster?view=day&date=${a.date.toISOString().slice(0, 10)}`,
  });
  return { outcome: "approved" as const };
}

export async function cancelReplacementRequest(requestId: string, actor: Actor, remarks: string) {
  const r = await prisma.replacementRequest.findUnique({ where: { id: requestId } });
  if (!r || r.status !== "PENDING_APPROVAL") throw new UserError("Only open requests can be cancelled.");
  if (r.requestedById !== actor.id && !isAdmin(actor) && !actor.roles?.includes("SHIFT_INCHARGE"))
    throw new UserError("Not authorised to cancel this request.");
  await prisma.$transaction([
    prisma.replacementAttempt.updateMany({
      where: { requestId, status: "PENDING" },
      data: { status: "WITHDRAWN", remarks: "Request cancelled", decidedAt: new Date() },
    }),
    prisma.replacementRequest.update({ where: { id: requestId }, data: { status: "CANCELLED", closedAt: new Date() } }),
  ]);
  await audit({
    entity: "ReplacementRequest",
    entityId: requestId,
    action: "CANCELLED",
    actor,
    previousStatus: "PENDING_APPROVAL",
    newStatus: "CANCELLED",
    remarks,
  });
}

/** Re-runs the search for an exhausted request (e.g. after new availability or eligibility changes). */
export async function retryExhausted(requestId: string, actor: Actor) {
  const r = await prisma.replacementRequest.findUnique({ where: { id: requestId }, include: { assignment: true } });
  if (!r || r.status !== "EXHAUSTED") throw new UserError("Only exhausted requests can be re-run.");
  if (r.assignment.status !== "ACTIVE" || r.assignment.startsAt <= new Date()) throw new UserError("Shift is no longer open.");
  await prisma.replacementRequest.update({ where: { id: requestId }, data: { status: "PENDING_APPROVAL", closedAt: null } });
  await audit({ entity: "ReplacementRequest", entityId: requestId, action: "REOPENED", actor, previousStatus: "EXHAUSTED", newStatus: "PENDING_APPROVAL" });
  await proposeNext(requestId, actor);
}

/** Withdraws pending proposals for an employee who has become unavailable (e.g. their leave was approved). */
export async function withdrawProposalsFor(employeeId: string, from: Date, to: Date, actor: Actor, why: string) {
  const pending = await prisma.replacementAttempt.findMany({
    where: { candidateId: employeeId, status: "PENDING", request: { assignment: { startsAt: { lt: to }, endsAt: { gt: from } } } },
  });
  for (const p of pending) {
    const { count } = await prisma.replacementAttempt.updateMany({
      where: { id: p.id, status: "PENDING" },
      data: { status: "WITHDRAWN", remarks: why, decidedAt: new Date() },
    });
    if (!count) continue;
    await audit({ entity: "ReplacementRequest", entityId: p.requestId, action: "CANDIDATE_WITHDRAWN", actor, previousStatus: "PENDING", newStatus: "WITHDRAWN", remarks: why });
    await proposeNext(p.requestId, actor);
  }
}

/** Scheduled job: approval reminders and escalation on timeout. */
export async function processApprovalTimeouts(now = new Date()) {
  const s = await getSettings();
  const remindBefore = new Date(now.getTime() - s.approvalReminderHours * 3_600_000);
  const escalateBefore = new Date(now.getTime() - s.approvalEscalationHours * 3_600_000);
  let reminded = 0;
  let escalated = 0;
  let expired = 0;

  // Shifts that started while still awaiting a replacement decision become vacant.
  const stale = await prisma.replacementRequest.findMany({
    where: { status: "PENDING_APPROVAL", assignment: { startsAt: { lte: now } } },
    include: { assignment: { include: { shiftType: true } } },
  });
  for (const r of stale) {
    await prisma.$transaction([
      prisma.replacementAttempt.updateMany({
        where: { requestId: r.id, status: "PENDING" },
        data: { status: "WITHDRAWN", remarks: "Shift started before a decision was made", decidedAt: now },
      }),
      prisma.replacementRequest.update({ where: { id: r.id }, data: { status: "EXHAUSTED", closedAt: now } }),
    ]);
    await audit({ entity: "ReplacementRequest", entityId: r.id, action: "EXPIRED", previousStatus: "PENDING_APPROVAL", newStatus: "EXHAUSTED", remarks: "Shift started before approval" });
    await notify([r.requestedById, ...(await usersWithRole("SHIFT_INCHARGE"))], {
      kind: "NO_REPLACEMENT_AVAILABLE",
      title: "Shift started without an approved replacement",
      body: `${r.assignment.shiftType.name} shift on ${fmtDate(r.assignment.date)} started with no approved replacement.`,
      link: `/replacements/${r.id}`,
    });
    expired++;
  }

  const pending = await prisma.replacementAttempt.findMany({
    where: { status: "PENDING", request: { status: "PENDING_APPROVAL" } },
    include: { candidate: true, request: { include: { assignment: { include: { shiftType: true } } } } },
  });
  for (const p of pending) {
    const since = p.escalatedAt ?? p.createdAt;
    const link = `/replacements/${p.requestId}`;
    const what = `${p.request.assignment.shiftType.name} shift on ${fmtDate(p.request.assignment.date)}`;
    if (since <= escalateBefore) {
      const target = await resolveEscalation(p.candidate.departmentId, p.approverId);
      if (target) {
        await prisma.replacementAttempt.update({ where: { id: p.id }, data: { approverId: target, escalatedAt: now, reminderSentAt: null } });
        await audit({
          entity: "ReplacementRequest",
          entityId: p.requestId,
          action: "APPROVAL_ESCALATED",
          remarks: `No decision within ${s.approvalEscalationHours}h; escalated.`,
          data: { from: p.approverId, to: target },
        });
        await notify([target, p.approverId], {
          kind: "APPROVAL_ESCALATED",
          title: "Replacement approval escalated",
          body: `Approval for ${p.candidate.name} (${what}) was not actioned within ${s.approvalEscalationHours}h and has been escalated.`,
          link,
        });
        escalated++;
        continue;
      }
    }
    if (since <= remindBefore && !p.reminderSentAt) {
      await prisma.replacementAttempt.update({ where: { id: p.id }, data: { reminderSentAt: now } });
      await notify([p.approverId], {
        kind: "APPROVAL_REMINDER",
        title: "Reminder: replacement approval pending",
        body: `${p.candidate.name} is awaiting your approval for ${what}.`,
        link,
      });
      reminded++;
    }
  }
  return { reminded, escalated, expired };
}
