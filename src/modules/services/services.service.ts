import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { Prisma } from '@prisma/client';

export const createService = async (input: {
  name: string;
  code: string;
  category: string;
  description?: string;
  price: number;
  estimatedCompletionMins?: number;
  branchId?: string | null;
}) => {
  return prisma.service.create({
    data: {
      name: input.name,
      code: input.code.toUpperCase(),
      category: input.category,
      description: input.description,
      price: new Prisma.Decimal(input.price),
      estimatedCompletionMins: input.estimatedCompletionMins ?? 60,
      branchId: input.branchId ?? null,
    },
  });
};

export const listServices = async (query: Record<string, unknown>) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);

  const where: Prisma.ServiceWhereInput = { deletedAt: null };
  if (typeof query.category === 'string') where.category = query.category;
  if (typeof query.branchId === 'string') where.branchId = query.branchId;
  if (query.isActive !== undefined) where.isActive = query.isActive === 'true';
  if (typeof query.search === 'string' && query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { code: { contains: query.search, mode: 'insensitive' } },
      { category: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.service.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: { branch: { select: { id: true, name: true, code: true } } },
    }),
    prisma.service.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getServiceById = async (id: string) => {
  const service = await prisma.service.findFirst({
    where: { id, deletedAt: null },
    include: { branch: { select: { id: true, name: true, code: true } } },
  });
  if (!service) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Diagnostic service not found');
  }
  return service;
};

export const updateService = async (id: string, data: Record<string, unknown>) => {
  await getServiceById(id);
  const updateData: Prisma.ServiceUpdateInput = { ...data };
  if (typeof data.price === 'number') {
    updateData.price = new Prisma.Decimal(data.price);
  }
  return prisma.service.update({ where: { id }, data: updateData });
};

export const deleteService = async (id: string) => {
  await getServiceById(id);
  await prisma.service.update({
    where: { id },
    data: { deletedAt: new Date(), isActive: false },
  });
};

