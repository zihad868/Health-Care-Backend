import { z } from 'zod';

export const createOrderSchema = z.object({
  body: z.object({
    patientId: z.string().uuid(),
    serviceId: z.string().uuid(),
    branchId: z.string().uuid(),
    assignedTechId: z.string().uuid().optional(),
    orderedByDoctorId: z.string().uuid().optional(),
    notes: z.string().optional(),
  }),
});

export const updateOrderStatusSchema = z.object({
  body: z.object({
    status: z.enum([
      'CREATED',
      'SAMPLE_COLLECTED',
      'PROCESSING',
      'RESULT_ENTERED',
      'REVIEW',
      'APPROVED',
      'DELIVERED',
      'CANCELLED',
    ]),
  }),
});

export const createSampleSchema = z.object({
  body: z.object({
    testOrderId: z.string().uuid(),
    sampleType: z.string().min(2),
    notes: z.string().optional(),
  }),
});

export const updateSampleStatusSchema = z.object({
  body: z.object({
    status: z.enum(['PENDING', 'COLLECTED', 'IN_TRANSIT', 'RECEIVED', 'REJECTED', 'PROCESSED']),
    notes: z.string().optional(),
  }),
});

export const createResultSchema = z.object({
  body: z.object({
    testOrderId: z.string().uuid(),
    parameterName: z.string().min(1),
    value: z.string().min(1),
    unit: z.string().optional(),
    referenceRange: z.string().optional(),
    isAbnormal: z.boolean().optional(),
    remarks: z.string().optional(),
  }),
});

export const updateResultSchema = z.object({
  body: z.object({
    value: z.string().min(1).optional(),
    unit: z.string().optional(),
    referenceRange: z.string().optional(),
    isAbnormal: z.boolean().optional(),
    remarks: z.string().optional(),
  }),
});

