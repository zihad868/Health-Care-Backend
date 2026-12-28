import { z } from 'zod';

export const createInvoiceSchema = z.object({
  body: z.object({
    patientId: z.string().uuid(),
    appointmentId: z.string().uuid().optional(),
    branchId: z.string().uuid(),
    items: z
      .array(
        z.object({
          serviceId: z.string().uuid().optional(),
          description: z.string().min(2),
          quantity: z.number().int().positive().default(1),
          unitPrice: z.number().nonnegative(),
        })
      )
      .min(1),
    discountAmount: z.number().nonnegative().optional(),
    discountReason: z.string().optional(),
  }),
});

export const applyDiscountSchema = z.object({
  body: z.object({
    discountAmount: z.number().nonnegative(),
    discountReason: z.string().min(2),
  }),
});

