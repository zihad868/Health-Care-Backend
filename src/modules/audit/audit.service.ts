import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { Prisma, UserRole } from '@prisma/client';

export const listAuditLogs = async (query: Record<string, unknown>, actor: AuthUser) => {
  const { page, limit, skip } = parsePagination(query);

  const where: Prisma.AuditLogWhereInput = {};
  if (actor.role === UserRole.ADMIN && actor.branchId) {
    where.branchId = actor.branchId;
  } else if (typeof query.branchId === 'string') {
    where.branchId = query.branchId;
  }

  if (typeof query.entityType === 'string') where.entityType = query.entityType;
  if (typeof query.userId === 'string') where.userId = query.userId;
  if (typeof query.action === 'string') where.action = { contains: query.action, mode: 'insensitive' };

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, email: true, roleName: true } },
        branch: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getAuditLogById = async (id: string) => {
  const log = await prisma.auditLog.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, roleName: true } },
      branch: { select: { id: true, name: true, code: true } },
    },
  });
  if (!log) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Audit log not found');
  }
  return log;
};

