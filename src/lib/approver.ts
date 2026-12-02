import { prisma } from "./db";
import { todayIST } from "./time";

/**
 * Resolves the approving authority for a department on a given day:
 * an active HoD delegation wins, otherwise the HoD. If there is no HoD, or the HoD would approve
 * their own case (`excludeId`), it falls back to an administrator.
 */
export async function resolveApprover(departmentId: string, excludeId?: string, day = todayIST()) {
  const delegation = await prisma.hodDelegation.findFirst({
    where: { departmentId, startDate: { lte: day }, endDate: { gte: day }, delegate: { active: true } },
    orderBy: { createdAt: "desc" },
  });
  const dept = await prisma.department.findUnique({ where: { id: departmentId }, include: { hod: true } });
  const options = [delegation?.delegateId, dept?.hod?.active ? dept.hodId : null].filter(
    (x): x is string => !!x && x !== excludeId,
  );
  if (options.length) return options[0];
  const admin = await prisma.employee.findFirst({
    where: { active: true, roles: { has: "ADMIN" }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    orderBy: { empCode: "asc" },
  });
  if (!admin) throw new Error("No approving authority configured (no HoD, delegate or administrator)");
  return admin.id;
}

/** Escalation target when an approval times out: delegate if not already approver, else an administrator. */
export async function resolveEscalation(departmentId: string, currentApproverId: string) {
  const day = todayIST();
  const delegation = await prisma.hodDelegation.findFirst({
    where: { departmentId, startDate: { lte: day }, endDate: { gte: day }, delegateId: { not: currentApproverId } },
  });
  if (delegation) return delegation.delegateId;
  const admin = await prisma.employee.findFirst({
    where: { active: true, roles: { has: "ADMIN" }, id: { not: currentApproverId } },
    orderBy: { empCode: "asc" },
  });
  return admin?.id ?? null;
}
