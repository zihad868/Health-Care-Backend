import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { BranchStatus, Prisma, UserRole } from '@prisma/client';
import { createAuditLog } from '../audit/audit.helper';

export const createBranch = async (
  input: { name: string; code: string; address: string; phone: string; email?: string },
  actor: AuthUser
) => {
  const branch = await prisma.branch.create({
    data: {
      name: input.name,
      code: input.code.toUpperCase(),
      address: input.address,
      phone: input.phone,
      email: input.email,
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'BRANCH_CREATED',
    entityType: 'Branch',
    entityId: branch.id,
    branchId: branch.id,
  });

  return branch;
};

export const listBranches = async (query: Record<string, unknown>, actor: AuthUser) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);

  const where: Prisma.BranchWhereInput = { deletedAt: null };
  if (actor.role !== UserRole.SUPER_ADMIN && actor.role !== UserRole.PATIENT && actor.branchId) {
    where.id = actor.branchId;
  }
  if (typeof query.status === 'string') {
    where.status = query.status as BranchStatus;
  }
  if (typeof query.search === 'string' && query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { code: { contains: query.search, mode: 'insensitive' } },
      { address: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.branch.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
    }),
    prisma.branch.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getBranchById = async (id: string, actor: AuthUser) => {
  if (actor.role !== UserRole.SUPER_ADMIN && actor.role !== UserRole.PATIENT && actor.branchId && actor.branchId !== id) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Access denied to this branch');
  }

  const branch = await prisma.branch.findFirst({
    where: { id, deletedAt: null },
  });
  if (!branch) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Branch not found');
  }
  return branch;
};

export const updateBranch = async (
  id: string,
  data: { name?: string; address?: string; phone?: string; email?: string | null; status?: BranchStatus },
  actor: AuthUser
) => {
  await getBranchById(id, actor);
  const updated = await prisma.branch.update({
    where: { id },
    data,
  });

  await createAuditLog({
    userId: actor.id,
    action: 'BRANCH_UPDATED',
    entityType: 'Branch',
    entityId: id,
    branchId: id,
  });

  return updated;
};

export const deleteBranch = async (id: string, actor: AuthUser) => {
  await getBranchById(id, actor);
  await prisma.branch.update({
    where: { id },
    data: { deletedAt: new Date(), status: BranchStatus.INACTIVE },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'BRANCH_DELETED',
    entityType: 'Branch',
    entityId: id,
    branchId: id,
  });
};

export const getBranchStats = async (id: string, actor: AuthUser) => {
  await getBranchById(id, actor);

  const [doctorsCount, appointmentsCount, testOrdersCount, revenueAgg] = await Promise.all([
    prisma.doctor.count({ where: { branchId: id, deletedAt: null } }),
    prisma.appointment.count({ where: { branchId: id, deletedAt: null } }),
    prisma.testOrder.count({ where: { branchId: id } }),
    prisma.invoice.aggregate({
      where: { branchId: id },
      _sum: { paidAmount: true, dueAmount: true, totalAmount: true },
    }),
  ]);

  return {
    branchId: id,
    doctorsCount,
    appointmentsCount,
    testOrdersCount,
    totalRevenue: revenueAgg._sum.paidAmount ?? 0,
    outstandingAmount: revenueAgg._sum.dueAmount ?? 0,
  };
};

