import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { InvoiceStatus, PaymentMethod, PaymentStatus, Prisma, RefundStatus } from '@prisma/client';
import { createAuditLog } from '../audit/audit.helper';

export const processPayment = async (
  input: {
    invoiceId: string;
    amount: number;
    method: PaymentMethod;
    reference?: string;
    idempotencyKey: string;
  },
  actor: AuthUser
) => {
  // Idempotency check
  const existingPayment = await prisma.payment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existingPayment) {
    return existingPayment;
  }

  const paymentAmount = new Prisma.Decimal(input.amount);
  const paymentNumber = `PAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  return prisma.$transaction(async (tx) => {
    // Lock invoice row to prevent concurrent payment race conditions
    await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${input.invoiceId} FOR UPDATE`;

    const invoice = await tx.invoice.findUnique({ where: { id: input.invoiceId } });
    if (!invoice) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Invoice not found');
    }
    if (invoice.status === InvoiceStatus.PAID) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invoice is already fully paid');
    }
    if (paymentAmount.gt(invoice.dueAmount)) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Payment amount exceeds due amount');
    }

    const payment = await tx.payment.create({
      data: {
        paymentNumber,
        invoiceId: input.invoiceId,
        amount: paymentAmount,
        method: input.method,
        status: PaymentStatus.CONFIRMED,
        reference: input.reference,
        idempotencyKey: input.idempotencyKey,
        receivedBy: actor.id,
      },
    });

    const newPaid = invoice.paidAmount.add(paymentAmount);
    const newDue = invoice.totalAmount.sub(newPaid);
    const newStatus = newDue.lte(0) ? InvoiceStatus.PAID : InvoiceStatus.PARTIALLY_PAID;

    await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: newPaid,
        dueAmount: Prisma.Decimal.max(new Prisma.Decimal(0), newDue),
        status: newStatus,
      },
    });

    await createAuditLog(
      {
        userId: actor.id,
        action: 'PAYMENT_PROCESSED',
        entityType: 'Payment',
        entityId: payment.id,
        branchId: invoice.branchId,
        metadata: { amount: input.amount, method: input.method },
      },
      tx
    );

    return payment;
  });
};

export const listPayments = async (query: Record<string, unknown>) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);
  const where: Prisma.PaymentWhereInput = {};
  if (typeof query.invoiceId === 'string') where.invoiceId = query.invoiceId;
  if (typeof query.method === 'string') where.method = query.method as PaymentMethod;

  const [items, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        invoice: { select: { id: true, invoiceNumber: true, patientId: true } },
      },
    }),
    prisma.payment.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getPaymentById = async (id: string) => {
  const payment = await prisma.payment.findUnique({
    where: { id },
    include: { invoice: true, refunds: true },
  });
  if (!payment) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Payment not found');
  }
  return payment;
};

export const getPaymentsByInvoice = async (invoiceId: string) => {
  return prisma.payment.findMany({
    where: { invoiceId },
    orderBy: { paidAt: 'desc' },
  });
};

export const createRefund = async (
  input: { invoiceId: string; paymentId: string; amount: number; reason: string },
  actor: AuthUser
) => {
  const payment = await prisma.payment.findUnique({
    where: { id: input.paymentId },
    include: { refunds: { where: { status: { in: ['PENDING', 'APPROVED', 'PROCESSED'] } } } },
  });
  if (!payment || payment.invoiceId !== input.invoiceId) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Payment not found for this invoice');
  }

  const alreadyRefunded = payment.refunds.reduce(
    (sum, r) => sum.add(r.amount),
    new Prisma.Decimal(0)
  );
  const refundableBalance = payment.amount.sub(alreadyRefunded);
  const refundAmount = new Prisma.Decimal(input.amount);

  if (refundAmount.gt(refundableBalance)) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Refund amount exceeds refundable balance (${refundableBalance.toString()})`
    );
  }

  const refundNumber = `RFD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const refund = await prisma.refund.create({
    data: {
      refundNumber,
      invoiceId: input.invoiceId,
      paymentId: input.paymentId,
      amount: refundAmount,
      reason: input.reason,
      status: RefundStatus.PENDING,
      requestedBy: actor.id,
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'REFUND_REQUESTED',
    entityType: 'Refund',
    entityId: refund.id,
    metadata: { amount: input.amount, reason: input.reason },
  });

  return refund;
};

export const listRefunds = async (query: Record<string, unknown>) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);
  const where: Prisma.RefundWhereInput = {};
  if (typeof query.status === 'string') where.status = query.status as RefundStatus;

  const [items, total] = await Promise.all([
    prisma.refund.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: { invoice: { select: { invoiceNumber: true } }, payment: { select: { paymentNumber: true } } },
    }),
    prisma.refund.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getRefundById = async (id: string) => {
  const refund = await prisma.refund.findUnique({
    where: { id },
    include: { invoice: true, payment: true },
  });
  if (!refund) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Refund not found');
  }
  return refund;
};

export const approveRefund = async (id: string, actor: AuthUser) => {
  return prisma.$transaction(async (tx) => {
    const refund = await tx.refund.findUnique({ where: { id }, include: { invoice: true } });
    if (!refund) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Refund not found');
    }
    if (refund.status !== RefundStatus.PENDING) {
      throw new ApiError(httpStatus.BAD_REQUEST, `Refund is already ${refund.status}`);
    }

    const updatedRefund = await tx.refund.update({
      where: { id },
      data: {
        status: RefundStatus.APPROVED,
        approvedBy: actor.id,
        approvedAt: new Date(),
      },
    });

    const newPaid = Prisma.Decimal.max(
      new Prisma.Decimal(0),
      refund.invoice.paidAmount.sub(refund.amount)
    );
    const newDue = refund.invoice.totalAmount.sub(newPaid);

    await tx.invoice.update({
      where: { id: refund.invoiceId },
      data: {
        paidAmount: newPaid,
        dueAmount: newDue,
        status: newPaid.eq(0) ? InvoiceStatus.REFUNDED : InvoiceStatus.PARTIALLY_PAID,
      },
    });

    await createAuditLog(
      {
        userId: actor.id,
        action: 'REFUND_APPROVED',
        entityType: 'Refund',
        entityId: id,
        branchId: refund.invoice.branchId,
      },
      tx
    );

    return updatedRefund;
  });
};

