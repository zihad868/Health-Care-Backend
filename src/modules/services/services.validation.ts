import { z } from 'zod';

export const createServiceSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    code: z.string().min(2).max(30),
    category: z.string().min(2),
    description: z.string().optional(),
    price: z.number().positive(),
    estimatedCompletionMins: z.number().int().positive().optional(),
    branchId: z.string().uuid().optional().nullable(),
  }),
});

export const updateServiceSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    category: z.string().min(2).optional(),
    description: z.string().optional().nullable(),
    price: z.number().positive().optional(),
    estimatedCompletionMins: z.number().int().positive().optional(),
    branchId: z.string().uuid().optional().nullable(),
    isActive: z.boolean().optional(),
  }),
});

