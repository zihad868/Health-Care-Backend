import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { Gender, Prisma, UserRole } from '@prisma/client';
import { createAuditLog } from '../audit/audit.helper';

const ensurePatientAccess = async (patientId: string, actor: AuthUser) => {
  const patient = await prisma.patient.findFirst({
    where: { id: patientId, deletedAt: null },
  });
  if (!patient) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Patient not found');
  }

  if (actor.role === UserRole.PATIENT && patient.userId !== actor.id) {
    throw new ApiError(httpStatus.FORBIDDEN, 'You can only access your own patient record');
  }

  return patient;
};

export const createPatient = async (
  input: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    dateOfBirth: string;
    gender: Gender;
    bloodGroup?: string;
    address?: string;
    emergencyContact?: string;
    allergies?: string;
    medicalHistory?: string;
  },
  actor: AuthUser
) => {
  const dob = new Date(input.dateOfBirth);
  const existing = await prisma.patient.findFirst({
    where: {
      phone: input.phone,
      dateOfBirth: dob,
      deletedAt: null,
    },
  });

  if (existing) {
    throw new ApiError(
      httpStatus.CONFLICT,
      'A patient with the same phone number and date of birth already exists'
    );
  }

  const registrationNumber = `PAT-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const patient = await prisma.patient.create({
    data: {
      registrationNumber,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      email: input.email,
      dateOfBirth: dob,
      gender: input.gender,
      bloodGroup: input.bloodGroup,
      address: input.address,
      emergencyContact: input.emergencyContact,
      allergies: input.allergies,
      medicalHistory: input.medicalHistory,
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'PATIENT_CREATED',
    entityType: 'Patient',
    entityId: patient.id,
    branchId: actor.branchId,
  });

  return patient;
};

export const listPatients = async (query: Record<string, unknown>, actor: AuthUser) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);

  const where: Prisma.PatientWhereInput = { deletedAt: null };
  if (actor.role === UserRole.PATIENT) {
    where.userId = actor.id;
  }

  if (typeof query.search === 'string' && query.search) {
    where.OR = [
      { firstName: { contains: query.search, mode: 'insensitive' } },
      { lastName: { contains: query.search, mode: 'insensitive' } },
      { phone: { contains: query.search, mode: 'insensitive' } },
      { registrationNumber: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.patient.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
    }),
    prisma.patient.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getPatientById = async (id: string, actor: AuthUser) => {
  const patient = await ensurePatientAccess(id, actor);

  await createAuditLog({
    userId: actor.id,
    action: 'PATIENT_RECORD_ACCESSED',
    entityType: 'Patient',
    entityId: id,
    branchId: actor.branchId,
  });

  return patient;
};

export const updatePatient = async (
  id: string,
  data: Record<string, unknown>,
  actor: AuthUser
) => {
  await ensurePatientAccess(id, actor);

  const updated = await prisma.patient.update({
    where: { id },
    data,
  });

  await createAuditLog({
    userId: actor.id,
    action: 'PATIENT_UPDATED',
    entityType: 'Patient',
    entityId: id,
    branchId: actor.branchId,
  });

  return updated;
};

export const deletePatient = async (id: string, actor: AuthUser) => {
  await ensurePatientAccess(id, actor);

  await prisma.patient.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'PATIENT_DELETED',
    entityType: 'Patient',
    entityId: id,
    branchId: actor.branchId,
  });
};

export const getPatientAppointments = async (id: string, actor: AuthUser) => {
  await ensurePatientAccess(id, actor);

  return prisma.appointment.findMany({
    where: { patientId: id, deletedAt: null },
    include: {
      doctor: {
        select: {
          id: true,
          specialization: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
      branch: { select: { id: true, name: true, code: true } },
    },
    orderBy: { scheduledStart: 'desc' },
  });
};

export const getPatientReports = async (id: string, actor: AuthUser) => {
  await ensurePatientAccess(id, actor);

  const where: Prisma.MedicalReportWhereInput = { patientId: id };
  if (actor.role === UserRole.PATIENT) {
    where.status = { in: ['APPROVED', 'DELIVERED'] };
  }

  return prisma.medicalReport.findMany({
    where,
    include: {
      testOrder: {
        select: {
          id: true,
          orderNumber: true,
          service: { select: { name: true, category: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const getPatientPayments = async (id: string, actor: AuthUser) => {
  await ensurePatientAccess(id, actor);

  return prisma.payment.findMany({
    where: { invoice: { patientId: id } },
    include: {
      invoice: {
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          paidAmount: true,
          dueAmount: true,
          status: true,
        },
      },
    },
    orderBy: { paidAt: 'desc' },
  });
};

