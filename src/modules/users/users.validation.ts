import { z } from 'zod';

export const createUserSchema = z.object({
  body: z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    email: z.string().email(),
    phone: z.string().optional(),
    password: z.string().min(8),
    role: z.enum([
      'SUPER_ADMIN',
      'ADMIN',
      'RECEPTIONIST',
      'DOCTOR',
      'LAB_TECHNICIAN',
      'ACCOUNTANT',
    ]),
    branchId: z.string().uuid().optional().nullable(),
  }),
});

export const updateUserSchema = z.object({
  body: z.object({
    firstName: z.string().min(1).optional(),
    lastName: z.string().min(1).optional(),
    phone: z.string().optional(),
    branchId: z.string().uuid().optional().nullable(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
  }),
});

