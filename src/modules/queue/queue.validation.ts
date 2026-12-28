import { z } from 'zod';

export const checkInSchema = z.object({
  body: z.object({
    appointmentId: z.string().uuid().optional(),
    patientId: z.string().uuid(),
    doctorId: z.string().uuid(),
    branchId: z.string().uuid(),
  }),
});

