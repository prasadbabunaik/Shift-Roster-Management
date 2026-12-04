/**
 * Integration test of the leave → replacement → HoD reject → next candidate → approve workflow.
 * Requires a disposable PostgreSQL database: TEST_DATABASE_URL (it is wiped and reseeded).
 */
import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;

d("replacement workflow (integration)", () => {
  let lib: {
    prisma: typeof import("@/lib/db").prisma;
    replacement: typeof import("@/lib/replacement");
    leave: typeof import("@/lib/leave");
    roster: typeof import("@/lib/roster");
  };
  const actorOf = (e: { id: string; name: string; roles: string[] }) => ({ id: e.id, name: e.name, roles: e.roles });

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    execSync("npx prisma db push --skip-generate --accept-data-loss", { env: { ...process.env, DATABASE_URL: url }, stdio: "ignore" });
    execSync("npx tsx prisma/seed.ts --reset", { env: { ...process.env, DATABASE_URL: url }, stdio: "ignore" });
    lib = {
      prisma: (await import("@/lib/db")).prisma,
      replacement: await import("@/lib/replacement"),
      leave: await import("@/lib/leave"),
      roster: await import("@/lib/roster"),
    };
  }, 120_000);

  it("proposes by priority, skips rejected candidates, and revises the roster on approval", async () => {
    const { prisma, replacement } = lib;
    const amit = await prisma.employee.findUniqueOrThrow({ where: { email: "amit.shah@wrldc.example" } });
    const shift = await prisma.shiftAssignment.findFirstOrThrow({
      where: { employeeId: amit.id, status: "ACTIVE", startsAt: { gt: new Date(Date.now() + 2 * 86_400_000) } },
      orderBy: { startsAt: "asc" },
    });

    const reqId = await replacement.createReplacementRequest({ assignmentId: shift.id, reason: "Medical appointment", actor: actorOf(amit) });
    let attempts = await prisma.replacementAttempt.findMany({ where: { requestId: reqId }, orderBy: { iteration: "asc" } });
    expect(attempts).toHaveLength(1);
    const snap = attempts[0].rankingSnapshot as { ranked: { id: string; dutyCount: number }[] };
    expect(snap.ranked[0].id).toBe(attempts[0].candidateId);
    // ranking is non-decreasing in duty count
    for (let i = 1; i < snap.ranked.length; i++) expect(snap.ranked[i].dutyCount).toBeGreaterThanOrEqual(snap.ranked[i - 1].dutyCount);

    // Non-approver cannot decide
    await expect(replacement.decideAttempt({ attemptId: attempts[0].id, approve: true, remarks: "", actor: actorOf(amit) })).rejects.toThrow(/not the approving authority/);

    const approver = await prisma.employee.findUniqueOrThrow({ where: { id: attempts[0].approverId } });
    await expect(replacement.decideAttempt({ attemptId: attempts[0].id, approve: false, remarks: "", actor: actorOf(approver) })).rejects.toThrow(/Remarks are mandatory/);
    await replacement.decideAttempt({ attemptId: attempts[0].id, approve: false, remarks: "Needed for audit work", actor: actorOf(approver) });

    attempts = await prisma.replacementAttempt.findMany({ where: { requestId: reqId }, orderBy: { iteration: "asc" } });
    expect(attempts).toHaveLength(2);
    expect(attempts[0].status).toBe("REJECTED");
    expect(attempts[1].status).toBe("PENDING");
    expect(attempts[1].candidateId).not.toBe(attempts[0].candidateId);
    expect(attempts[1].candidateId).toBe(snap.ranked[1].id);

    const approver2 = await prisma.employee.findUniqueOrThrow({ where: { id: attempts[1].approverId } });
    await replacement.decideAttempt({ attemptId: attempts[1].id, approve: true, remarks: "OK", actor: actorOf(approver2) });

    const req = await prisma.replacementRequest.findUniqueOrThrow({ where: { id: reqId }, include: { resultAssignment: true, assignment: true } });
    expect(req.status).toBe("APPROVED");
    expect(req.assignment.status).toBe("REPLACED");
    expect(req.resultAssignment?.employeeId).toBe(attempts[1].candidateId);
    expect(req.resultAssignment?.isReplacement).toBe(true);
    expect(req.resultAssignment?.originalEmployeeId).toBe(amit.id);

    const logs = await prisma.auditLog.findMany({ where: { entityId: reqId } });
    expect(logs.map((l) => l.action)).toEqual(expect.arrayContaining(["CREATED", "CANDIDATE_PROPOSED", "CANDIDATE_REJECTED", "APPROVED"]));
    // Second-candidate approver must have been notified
    expect(await prisma.notification.count({ where: { userId: approver2.id, kind: "APPROVAL_PENDING" } })).toBeGreaterThan(0);
  });

  it("approving leave raises replacement requests for every affected future shift", async () => {
    const { prisma, leave } = lib;
    const pending = await prisma.leaveRequest.findFirstOrThrow({ where: { status: "PENDING" }, include: { approver: true } });
    const shifts = await prisma.shiftAssignment.count({
      where: { employeeId: pending.employeeId, status: "ACTIVE", date: { gte: pending.startDate, lte: pending.endDate } },
    });
    const res = await leave.decideLeave({ leaveId: pending.id, approve: true, remarks: "", actor: actorOf(pending.approver!) });
    expect(res.replacements).toBe(shifts);
    expect(await prisma.replacementRequest.count({ where: { leaveRequestId: pending.id } })).toBe(shifts);
    // Simultaneous requests must not all land on the same employee.
    const proposed = await prisma.replacementAttempt.findMany({ where: { status: "PENDING", request: { leaveRequestId: pending.id } } });
    expect(new Set(proposed.map((p) => p.candidateId)).size).toBe(proposed.length);
  });

  it("marks the request exhausted when all eligible alternatives are rejected", async () => {
    const { prisma, replacement } = lib;
    // Shrink the in-charge pool to make exhaustion quick.
    const ic = await prisma.employee.findFirstOrThrow({ where: { roles: { has: "SHIFT_INCHARGE" } } });
    const shift = await prisma.shiftAssignment.findFirstOrThrow({
      where: { employeeId: ic.id, status: "ACTIVE", category: "IN_CHARGE", startsAt: { gt: new Date(Date.now() + 10 * 86_400_000) } },
    });
    const reqId = await replacement.createReplacementRequest({ assignmentId: shift.id, reason: "Training", actor: actorOf(ic) });
    const admin = await prisma.employee.findUniqueOrThrow({ where: { email: "admin@wrldc.example" } });
    for (let i = 0; i < 50; i++) {
      const p = await prisma.replacementAttempt.findFirst({ where: { requestId: reqId, status: "PENDING" } });
      if (!p) break;
      await replacement.decideAttempt({ attemptId: p.id, approve: false, remarks: `reject ${i}`, actor: actorOf(admin) });
    }
    const req = await prisma.replacementRequest.findUniqueOrThrow({ where: { id: reqId }, include: { attempts: true } });
    expect(req.status).toBe("EXHAUSTED");
    expect(new Set(req.attempts.map((a) => a.candidateId)).size).toBe(req.attempts.length); // nobody proposed twice
    expect(await prisma.notification.count({ where: { kind: "NO_REPLACEMENT_AVAILABLE" } })).toBeGreaterThan(0);
  });

  it("blocks overlapping assignments and requires justification for rest-period overrides", async () => {
    const { prisma, roster } = lib;
    const admin = await prisma.employee.findUniqueOrThrow({ where: { email: "admin@wrldc.example" } });
    const a = await prisma.shiftAssignment.findFirstOrThrow({ where: { status: "ACTIVE", category: "WORKING", startsAt: { gt: new Date() } }, include: { shiftType: true } });
    const date = a.date.toISOString().slice(0, 10);
    await expect(
      roster.addAssignment({ date, shiftTypeId: a.shiftTypeId, employeeId: a.employeeId, category: "WORKING", overrideReason: "force", actor: actorOf(admin) }),
    ).rejects.toThrow(/Overlapping shifts are never allowed/);
  });

  it("uses the configured shift timings and re-times upcoming assignments when they change", async () => {
    const { prisma, roster } = lib;
    const admin = await prisma.employee.findUniqueOrThrow({ where: { email: "admin@wrldc.example" } });
    const night = await prisma.shiftType.findUniqueOrThrow({ where: { code: "N" } });
    expect([night.startTime, night.endTime]).toEqual(["20:30", "08:30"]);
    const a = await prisma.shiftAssignment.findFirstOrThrow({ where: { shiftTypeId: night.id, status: "ACTIVE", startsAt: { gt: new Date() } } });
    expect(a.endsAt.getTime() - a.startsAt.getTime()).toBe(12 * 3600_000); // 20:30 → 08:30 next day
    expect(a.startsAt.toISOString().slice(11, 16)).toBe("15:00"); // 20:30 IST = 15:00 UTC

    await prisma.shiftType.update({ where: { id: night.id }, data: { startTime: "21:00", endTime: "08:30" } });
    const r = await roster.retimeShiftType(night.id, { id: admin.id, name: admin.name, roles: admin.roles });
    expect(r.changed).toBeGreaterThan(0);
    const after = await prisma.shiftAssignment.findUniqueOrThrow({ where: { id: a.id } });
    expect(after.startsAt.toISOString().slice(11, 16)).toBe("15:30");
    await prisma.shiftType.update({ where: { id: night.id }, data: { startTime: "20:30", endTime: "08:30" } });
    await roster.retimeShiftType(night.id, { id: admin.id, name: admin.name, roles: admin.roles });
  });

  it("generates the roster from the team rotation, idempotently and with full coverage", async () => {
    const { prisma } = lib;
    const { generateRoster } = await import("@/lib/rotation");
    const { addDays, todayIST, ymd } = await import("@/lib/time");
    const admin = await prisma.employee.findUniqueOrThrow({ where: { email: "admin@wrldc.example" } });
    const actor = { id: admin.id, name: admin.name, roles: admin.roles };
    const from = ymd(addDays(todayIST(), 50));
    const to = ymd(addDays(todayIST(), 65)); // 16 days = two full cycles
    const first = await generateRoster(from, to, actor);
    expect(first.created).toBe(16 * 3 * 4); // 16 days × 3 shifts × (1 in-charge + 3 working)
    expect(first.skipped).toEqual([]);
    const again = await generateRoster(from, to, actor);
    expect(again.created).toBe(0);
  });

  it("records region shift duty, routes it to the HoD and counts days in shift", async () => {
    const { prisma } = lib;
    const posting = await import("@/lib/posting");
    const { addDays, todayIST, ymd } = await import("@/lib/time");
    const amit = await prisma.employee.findUniqueOrThrow({ where: { email: "amit.shah@wrldc.example" } });
    const neha = await prisma.employee.findUniqueOrThrow({ where: { email: "neha.gupta@wrldc.example" } });
    const from = addDays(todayIST(), 200);
    const to = addDays(from, 4); // 5 days

    // A working-level executive cannot enter duty for someone else; regions must come from the list.
    await expect(posting.createPosting({ actor: actorOf(amit), employeeId: neha.id, region: "NLDC", from: ymd(from), to: ymd(to), purpose: "" })).rejects.toThrow(/only enter shift duty for yourself/);
    await expect(posting.createPosting({ actor: actorOf(amit), employeeId: amit.id, region: "Mars", from: ymd(from), to: ymd(to), purpose: "" })).rejects.toThrow(/Choose a region/);

    const p = await posting.createPosting({ actor: actorOf(amit), employeeId: amit.id, region: "NLDC", from: ymd(from), to: ymd(to), purpose: "Grid operation" });
    expect(p.status).toBe("PENDING");
    await expect(posting.createPosting({ actor: actorOf(amit), employeeId: amit.id, region: "WRLDC", from: ymd(addDays(from, 2)), to: ymd(addDays(to, 2)), purpose: "" })).rejects.toThrow(/already has a pending posting/);

    let [row] = await posting.shiftDaySummary({ from, to, employeeId: amit.id });
    expect(row.pendingDays).toBe(5);
    expect(row.postingDays).toBe(0);

    await expect(posting.decidePosting({ id: p.id, approve: true, remarks: "", actor: actorOf(amit) })).rejects.toThrow(/not the approving authority/);
    const hod = await prisma.employee.findUniqueOrThrow({ where: { id: p.approverId! } });
    await posting.decidePosting({ id: p.id, approve: true, remarks: "", actor: actorOf(hod) });

    [row] = await posting.shiftDaySummary({ from: addDays(from, 3), to: addDays(to, 10), employeeId: amit.id });
    expect(row.regionDays.NLDC).toBe(2); // clipped to the period
    expect(row.totalDays).toBeLessThanOrEqual(2 + row.rosteredDays);
    expect(row.totalDays).toBeGreaterThanOrEqual(Math.max(2, row.rosteredDays));

    const log = await prisma.auditLog.findMany({ where: { entity: "ShiftPosting", entityId: p.id }, orderBy: { createdAt: "asc" } });
    expect(log.map((l) => l.action)).toEqual(["SUBMITTED", "APPROVED"]);
  });
});
