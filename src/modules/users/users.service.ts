import bcrypt from 'bcryptjs';
import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { UserRole, UserStatus, Prisma } from '@prisma/client';
import { createAuditLog } from '../audit/audit.helper';

export const createUser = async (
  input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
    role: UserRole;
    branchId?: string | null;
  },
  actor: AuthUser
) => {
  if (actor.role === UserRole.ADMIN && (input.role === UserRole.SUPER_ADMIN || input.role === UserRole.ADMIN)) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Admins cannot create SUPER_ADMIN or ADMIN accounts');
  }

  const branchId = actor.role === UserRole.ADMIN ? actor.branchId : input.branchId ?? null;
  if (input.role !== UserRole.SUPER_ADMIN && !branchId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'branchId is required for branch staff');
  }

  const role = await prisma.role.findUnique({ where: { name: input.role } });
  if (!role) {
    throw new ApiError(httpStatus.BAD_REQUEST, `Role ${input.role} not found`);
  }

  const hashedPassword = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      password: hashedPassword,
      roleId: role.id,
      roleName: input.role,
      branchId,
      status: UserStatus.ACTIVE,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      roleName: true,
      branchId: true,
      status: true,
      createdAt: true,
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'USER_CREATED',
    entityType: 'User',
    entityId: user.id,
    branchId: user.branchId,
    metadata: { role: user.roleName },
  });

  return user;
};

export const listUsers = async (query: Record<string, unknown>, actor: AuthUser) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);

  const where: Prisma.UserWhereInput = { deletedAt: null };
  if (actor.role === UserRole.ADMIN && actor.branchId) {
    where.branchId = actor.branchId;
  } else if (typeof query.branchId === 'string') {
    where.branchId = query.branchId;
  }

  if (typeof query.role === 'string') {
    where.roleName = query.role as UserRole;
  }
  if (typeof query.status === 'string') {
    where.status = query.status as UserStatus;
  }
  if (typeof query.search === 'string' && query.search) {
    where.OR = [
      { firstName: { contains: query.search, mode: 'insensitive' } },
      { lastName: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        roleName: true,
        branchId: true,
        status: true,
        createdAt: true,
        branch: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const updateUser = async (
  id: string,
  data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    branchId?: string | null;
    status?: UserStatus;
  },
  actor: AuthUser
) => {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User not found');
  }

  if (actor.role === UserRole.ADMIN && existing.branchId !== actor.branchId) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Cannot modify user from another branch');
  }

  const updated = await prisma.user.update({
    where: { id },
    data,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      roleName: true,
      branchId: true,
      status: true,
      updatedAt: true,
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: id,
    branchId: updated.branchId,
  });

  return updated;
};

