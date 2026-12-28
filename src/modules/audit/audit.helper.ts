import { prisma } from '../../config/database';
import { Prisma } from '@prisma/client';

export interface AuditLogInput {
  userId?: string;
  action: string;
  entityType: string;
  entityId: string;
  branchId?: string | null;
  metadata?: Record<string, unknown>;
  correlationId?: string;
  ipAddress?: string;
}

export const createAuditLog = async (
  input: AuditLogInput,
  tx?: Prisma.TransactionClient
): Promise<void> => {
  const client = tx ?? prisma;
  await client.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      branchId: input.branchId ?? null,
      metadata: (input.metadata as Prisma.InputJsonValue) ?? undefined,
      correlationId: input.correlationId,
      ipAddress: input.ipAddress,
    },
  });
};

