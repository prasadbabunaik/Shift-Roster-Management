import { prisma } from "./db";
import { notify } from "./notify";
import { getSettings } from "./settings";
import { processApprovalTimeouts } from "./replacement";
import { fmtDateTime } from "./time";

/** Sends one reminder per upcoming shift within the configured window. */
export async function sendShiftReminders(now = new Date()) {
  const s = await getSettings();
  const until = new Date(now.getTime() + s.shiftReminderHours * 3_600_000);
  const due = await prisma.shiftAssignment.findMany({
    where: { status: "ACTIVE", reminderSentAt: null, startsAt: { gt: now, lte: until } },
    include: { shiftType: true },
  });
  for (const a of due) {
    await prisma.shiftAssignment.update({ where: { id: a.id }, data: { reminderSentAt: now } });
    await notify([a.employeeId], {
      kind: "SHIFT_REMINDER",
      title: `Upcoming duty: ${a.shiftType.name} shift`,
      body: `You are on ${a.shiftType.name} shift${a.category === "IN_CHARGE" ? " as Shift In-charge" : ""} starting ${fmtDateTime(a.startsAt)}.`,
      link: "/roster?view=week&mine=1",
    });
  }
  return due.length;
}

export async function runScheduledJobs(now = new Date()) {
  const approvals = await processApprovalTimeouts(now);
  const reminders = await sendShiftReminders(now);
  return { ...approvals, shiftReminders: reminders, ranAt: now.toISOString() };
}
