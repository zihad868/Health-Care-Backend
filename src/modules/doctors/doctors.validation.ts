import { z } from 'zod';

export const createDoctorSchema = z.object({
  body: z.object({
    userId: z.string().uuid(),
    branchId: z.string().uuid(),
    specialization: z.string().min(2),
    qualification: z.string().optional(),
    licenseNumber: z.string().min(3),
    consultationFee: z.number().positive(),
    avgConsultMinutes: z.number().int().min(5).max(120).optional(),
    bio: z.string().optional(),
  }),
});

export const updateDoctorSchema = z.object({
  body: z.object({
    branchId: z.string().uuid().optional(),
    specialization: z.string().min(2).optional(),
    qualification: z.string().optional(),
    consultationFee: z.number().positive().optional(),
    avgConsultMinutes: z.number().int().min(5).max(120).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE']).optional(),
    bio: z.string().optional(),
  }),
});

