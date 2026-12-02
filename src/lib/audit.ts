import { prisma } from "./db";
import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient | typeof prisma;

export type AuditEntry = {
  entity: string;
  entityId: string;
  action: string;
  actor?: { id: string; name: string } | null;
  subjectName?: string | null;
  previousStatus?: string | null;
  newStatus?: string | null;
  remarks?: string | null;
  data?: Prisma.InputJsonValue;
};

export async function audit(e: AuditEntry, tx: Tx = prisma) {
  await tx.auditLog.create({
    data: {
      entity: e.entity,
      entityId: e.entityId,
      action: e.action,
      actorId: e.actor?.id ?? null,
      actorName: e.actor?.name ?? "System",
      subjectName: e.subjectName ?? null,
      previousStatus: e.previousStatus ?? null,
      newStatus: e.newStatus ?? null,
      remarks: e.remarks ?? null,
      data: e.data,
    },
  });
}
