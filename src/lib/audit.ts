import type { AuditSeverity, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export interface AuditInput {
  actorUserId?: string | null;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  employeeId?: string | null;
  severity?: AuditSeverity;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function recordAuditEvent(
  input: AuditInput,
  tx?: Prisma.TransactionClient
) {
  const client = tx ?? prisma;
  return client.auditEvent.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      actorEmail: input.actorEmail,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      employeeId: input.employeeId ?? null,
      severity: input.severity ?? "INFO",
      details: (input.details ?? {}) as Prisma.InputJsonValue,
      ipAddress: input.ipAddress ?? null,
    },
  });
}
