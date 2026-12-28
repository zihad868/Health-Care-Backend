import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const createScheduleSchema = z.object({
  body: z.object({
    doctorId: z.string().uuid(),
    branchId: z.string().uuid(),
    dayOfWeek: z
      .enum(['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'])
      .optional(),
    exceptionDate: z.string().optional(),
    isUnavailable: z.boolean().optional(),
    startTime: z.string().regex(timeRegex, 'startTime must be HH:mm'),
    endTime: z.string().regex(timeRegex, 'endTime must be HH:mm'),
    slotDuration: z.number().int().min(5).max(120).optional(),
    notes: z.string().optional(),
  }),
});

export const updateScheduleSchema = z.object({
  body: z.object({
    startTime: z.string().regex(timeRegex, 'startTime must be HH:mm').optional(),
    endTime: z.string().regex(timeRegex, 'endTime must be HH:mm').optional(),
    slotDuration: z.number().int().min(5).max(120).optional(),
    isUnavailable: z.boolean().optional(),
    isActive: z.boolean().optional(),
    notes: z.string().optional(),
  }),
});

