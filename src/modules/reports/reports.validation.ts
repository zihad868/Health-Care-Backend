import { z } from 'zod';

export const createReportSchema = z.object({
  body: z.object({
    testOrderId: z.string().uuid(),
    summary: z.string().optional(),
    filePath: z.string().optional(),
  }),
});

