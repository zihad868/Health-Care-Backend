import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { InvoiceStatus, Prisma, UserRole } from '@prisma/client';
import { createAuditLog } from '../audit/audit.helper';

export const createInvoice = async (
  input: {
    patientId: string;
    appointmentId?: string;
    branchId: string;
    items: { serviceId?: string; description: string; quantity: number; unitPrice: number }[];
    discountAmount?: number;
    discountReason?: string;
  },
  actor: AuthUser
) => {
  let subtotal = new Prisma.Decimal(0);
  const preparedItems = input.items.map((item) => {
    const unitPrice = new Prisma.Decimal(item.unitPrice);
    const totalPrice = unitPrice.mul(item.quantity);
    subtotal = subtotal.add(totalPrice);
    return {
      serviceId: item.serviceId,
      description: item.description,
      quantity: item.quantity,
      unitPrice,
      totalPrice,
    };
  });

  const discount = new Prisma.Decimal(input.discountAmount ?? 0);
  if (discount.gt(subtotal)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Discount cannot exceed subtotal');
  }

  const totalAmount = subtotal.sub(discount);
  const invoiceNumber = `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const invoice = await prisma.invoice.create({
    data: {
      invoiceNumber,
      patientId: input.patientId,
      appointmentId: input.appointmentId,
      branchId: input.branchId,
      subtotal,
      discountAmount: discount,
      discountReason: input.discountReason,
      totalAmount,
      paidAmount: new Prisma.Decimal(0),
      dueAmount: totalAmount,
      status: totalAmount.eq(0) ? InvoiceStatus.PAID : InvoiceStatus.UNPAID,
      createdBy: actor.id,
      items: { create: preparedItems },
    },
    include: { items: true, patient: { select: { id: true, firstName: true, lastName: true } } },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'INVOICE_CREATED',
    entityType: 'Invoice',
    entityId: invoice.id,
    branchId: invoice.branchId,
  });

  return invoice;
};

export const listInvoices = async (query: Record<string, unknown>, actor: AuthUser) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);

  const where: Prisma.InvoiceWhereInput = {};
  if (actor.role !== UserRole.SUPER_ADMIN && actor.role !== UserRole.PATIENT && actor.branchId) {
    where.branchId = actor.branchId;
  } else if (typeof query.branchId === 'string') {
    where.branchId = query.branchId;
  }

  if (actor.role === UserRole.PATIENT) {
    const patient = await prisma.patient.findUnique({ where: { userId: actor.id } });
    where.patientId = patient?.id ?? 'none';
  } else if (typeof query.patientId === 'string') {
    where.patientId = query.patientId;
  }

  if (typeof query.status === 'string') {
    where.status = query.status as InvoiceStatus;
  }

  const [items, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        patient: { select: { id: true, firstName: true, lastName: true, registrationNumber: true } },
        branch: { select: { id: true, name: true } },
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getInvoiceById = async (id: string, actor: AuthUser) => {
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      items: true,
      payments: true,
      refunds: true,
      patient: true,
      branch: true,
    },
  });
  if (!invoice) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Invoice not found');
  }
  if (actor.role === UserRole.PATIENT && invoice.patient.userId !== actor.id) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Access denied');
  }
  return invoice;
};

export const updateInvoice = async (
  id: string,
  data: Record<string, unknown>,
  actor: AuthUser
) => {
  const existing = await getInvoiceById(id, actor);
  if (existing.status === InvoiceStatus.PAID) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Cannot modify a fully paid invoice');
  }

  return prisma.invoice.update({
    where: { id },
    data,
  });
};

export const applyDiscount = async (
  id: string,
  discountAmount: number,
  discountReason: string,
  actor: AuthUser
) => {
  const invoice = await getInvoiceById(id, actor);
  const discount = new Prisma.Decimal(discountAmount);
  if (discount.gt(invoice.subtotal)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Discount cannot exceed subtotal');
  }

  const totalAmount = invoice.subtotal.sub(discount);
  const dueAmount = Prisma.Decimal.max(new Prisma.Decimal(0), totalAmount.sub(invoice.paidAmount));
  const status = dueAmount.eq(0)
    ? InvoiceStatus.PAID
    : invoice.paidAmount.gt(0)
      ? InvoiceStatus.PARTIALLY_PAID
      : InvoiceStatus.UNPAID;

  const updated = await prisma.invoice.update({
    where: { id },
    data: {
      discountAmount: discount,
      discountReason,
      totalAmount,
      dueAmount,
      status,
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'INVOICE_DISCOUNT_APPLIED',
    entityType: 'Invoice',
    entityId: id,
    branchId: invoice.branchId,
    metadata: { discountAmount, discountReason },
  });

  return updated;
};

