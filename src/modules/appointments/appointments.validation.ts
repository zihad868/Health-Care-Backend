import { z } from 'zod';

export const createAppointmentSchema = z.object({
  body: z.object({
    patientId: z.string().uuid(),
    doctorId: z.string().uuid(),
    branchId: z.string().uuid(),
    scheduledStart: z.string().datetime(),
    scheduledEnd: z.string().datetime().optional(),
    reason: z.string().optional(),
  }),
});

export const updateAppointmentSchema = z.object({
  body: z.object({
    consultationNotes: z.string().optional(),
    reason: z.string().optional(),
  }),
});

export const cancelAppointmentSchema = z.object({
  body: z.object({
    cancellationReason: z.string().min(2).optional(),
  }),
});

export const rescheduleAppointmentSchema = z.object({
  body: z.object({
    scheduledStart: z.string().datetime(),
    scheduledEnd: z.string().datetime().optional(),
  }),
});

