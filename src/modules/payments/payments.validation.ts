import { z } from 'zod';

export const createPaymentSchema = z.object({
  body: z.object({
    invoiceId: z.string().uuid(),
    amount: z.number().positive(),
    method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'MOBILE_BANKING']),
    reference: z.string().optional(),
    idempotencyKey: z.string().min(6),
  }),
});

export const createRefundSchema = z.object({
  body: z.object({
    invoiceId: z.string().uuid(),
    paymentId: z.string().uuid(),
    amount: z.number().positive(),
    reason: z.string().min(3),
  }),
});

