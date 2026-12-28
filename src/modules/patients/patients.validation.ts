import { z } from 'zod';

export const createPatientSchema = z.object({
  body: z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    phone: z.string().min(6),
    email: z.string().email().optional(),
    dateOfBirth: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid dateOfBirth'),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
    bloodGroup: z.string().optional(),
    address: z.string().optional(),
    emergencyContact: z.string().optional(),
    allergies: z.string().optional(),
    medicalHistory: z.string().optional(),
  }),
});

export const updatePatientSchema = z.object({
  body: z.object({
    firstName: z.string().min(1).optional(),
    lastName: z.string().min(1).optional(),
    phone: z.string().min(6).optional(),
    email: z.string().email().optional().nullable(),
    bloodGroup: z.string().optional().nullable(),
    address: z.string().optional().nullable(),
    emergencyContact: z.string().optional().nullable(),
    allergies: z.string().optional().nullable(),
    medicalHistory: z.string().optional().nullable(),
  }),
});

