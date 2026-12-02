import { prisma } from "./db";
import { audit } from "./audit";
import { notify } from "./notify";
import { resolveApprover } from "./approver";
import { createReplacementRequest, withdrawProposalsFor, type Actor } from "./replacement";
import { dateOnly, dayRangeInterval, fmtDate, todayIST } from "./time";
import { UserError } from "./errors";

export const LEAVE_TYPES = ["Earned Leave", "Casual Leave", "Half Pay Leave", "Sick Leave", "Compensatory Off", "Special Leave", "Other"];

export async function applyLeave(input: { actor: Actor; leaveType: string; from: string; to: string; reason: string }) {
  const start = dateOnly(input.from);
  const end = dateOnly(input.to);
  if (end < start) throw new UserError("End date must be on or after the start date.");
  if (!LEAVE_TYPES.includes(input.leaveType)) throw new UserError("Invalid leave type.");
  if (!input.reason.trim()) throw new UserError("Reason is required.");
  const clash = await prisma.leaveRequest.findFirst({
    where: { employeeId: input.actor.id, status: { in: ["PENDING", "APPROVED"] }, startDate: { lte: end }, endDate: { gte: start } },
  });
  if (clash) throw new UserError(`Overlaps an existing ${clash.status.toLowerCase()} leave (${fmtDate(clash.startDate)} – ${fmtDate(clash.endDate)}).`);

  const me = await prisma.employee.findUniqueOrThrow({ where: { id: input.actor.id } });
  const approverId = await resolveApprover(me.departmentId, me.id);
  const leave = await prisma.leaveRequest.create({
    data: { employeeId: me.id, leaveType: input.leaveType, startDate: start, endDate: end, reason: input.reason.trim(), approverId },
  });
  await audit({ entity: "LeaveRequest", entityId: leave.id, action: "SUBMITTED", actor: input.actor, subjectName: me.name, newStatus: "PENDING", remarks: input.reason });
  const shifts = await prisma.shiftAssignment.count({ where: { employeeId: me.id, status: "ACTIVE", date: { gte: start, lte: end } } });
  await notify([approverId], {
    kind: "LEAVE_SUBMITTED",
    title: "Leave application pending approval",
    body: `${me.name} applied for ${input.leaveType} from ${fmtDate(start)} to ${fmtDate(end)}.${shifts ? ` ${shifts} rostered shift(s) will need replacement.` : ""}`,
    link: "/approvals",
  });
  await notify([me.id], { kind: "LEAVE_SUBMITTED", title: "Leave application submitted", body: `Your ${input.leaveType} application has been forwarded for approval.`, link: "/leave" });
  return leave.id;
}

export async function decideLeave(input: { leaveId: string; approve: boolean; remarks: string; actor: Actor }) {
  const leave = await prisma.leaveRequest.findUnique({ where: { id: input.leaveId }, include: { employee: true } });
  if (!leave || leave.status !== "PENDING") throw new UserError("Leave application not found or already decided.");
  if (leave.approverId !== input.actor.id && !input.actor.roles?.includes("ADMIN"))
    throw new UserError("You are not the approving authority for this application.");
  if (!input.approve && !input.remarks.trim()) throw new UserError("Remarks are mandatory when rejecting.");
  const status = input.approve ? "APPROVED" : "REJECTED";
  const { count } = await prisma.leaveRequest.updateMany({
    where: { id: leave.id, status: "PENDING" },
    data: { status, remarks: input.remarks.trim() || null, decidedAt: new Date(), approverId: input.actor.id },
  });
  if (!count) throw new UserError("Already decided.");
  await audit({
    entity: "LeaveRequest",
    entityId: leave.id,
    action: status,
    actor: input.actor,
    subjectName: leave.employee.name,
    previousStatus: "PENDING",
    newStatus: status,
    remarks: input.remarks,
  });
  await notify([leave.employeeId], {
    kind: input.approve ? "LEAVE_APPROVED" : "LEAVE_REJECTED",
    title: `Leave ${input.approve ? "approved" : "rejected"}`,
    body: `Your ${leave.leaveType} from ${fmtDate(leave.startDate)} to ${fmtDate(leave.endDate)} was ${status.toLowerCase()}.${input.remarks ? ` Remarks: ${input.remarks}` : ""}`,
    link: "/leave",
  });
  if (!input.approve) return { replacements: 0 };

  // Leave affects availability: withdraw this employee from pending proposals and replace their shifts.
  const iv = dayRangeInterval(leave.startDate, leave.endDate);
  await withdrawProposalsFor(leave.employeeId, iv.start, iv.end, input.actor, `${leave.employee.name} is on approved leave`);
  const affected = await prisma.shiftAssignment.findMany({
    where: { employeeId: leave.employeeId, status: "ACTIVE", date: { gte: leave.startDate, lte: leave.endDate }, startsAt: { gt: new Date() } },
    orderBy: { startsAt: "asc" },
  });
  for (const a of affected) {
    await createReplacementRequest({
      assignmentId: a.id,
      reason: `Approved ${leave.leaveType} (${fmtDate(leave.startDate)} – ${fmtDate(leave.endDate)})`,
      actor: input.actor,
      leaveRequestId: leave.id,
    });
  }
  return { replacements: affected.length };
}

export async function cancelLeave(leaveId: string, actor: Actor) {
  const leave = await prisma.leaveRequest.findUnique({ where: { id: leaveId } });
  if (!leave || leave.employeeId !== actor.id) throw new UserError("Leave application not found.");
  if (leave.status !== "PENDING" && !(leave.status === "APPROVED" && leave.startDate > todayIST()))
    throw new UserError("Only pending applications or approved leave that has not started can be cancelled.");
  await prisma.leaveRequest.update({ where: { id: leaveId }, data: { status: "CANCELLED" } });
  await audit({ entity: "LeaveRequest", entityId: leaveId, action: "CANCELLED", actor, previousStatus: leave.status, newStatus: "CANCELLED" });
  if (leave.approverId) {
    await notify([leave.approverId], { kind: "LEAVE_SUBMITTED", title: "Leave application cancelled", body: `${actor.name} cancelled leave from ${fmtDate(leave.startDate)} to ${fmtDate(leave.endDate)}.`, link: "/approvals" });
  }
}
