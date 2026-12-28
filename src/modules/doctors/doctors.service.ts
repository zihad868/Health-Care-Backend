import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { DoctorStatus, Prisma, UserRole } from '@prisma/client';
import { createAuditLog } from '../audit/audit.helper';
import { getDhakaDayOfWeek } from '../../utils/timezone';

export const createDoctor = async (
  input: {
    userId: string;
    branchId: string;
    specialization: string;
    qualification?: string;
    licenseNumber: string;
    consultationFee: number;
    avgConsultMinutes?: number;
    bio?: string;
  },
  actor: AuthUser
) => {
  if (actor.role === UserRole.ADMIN && actor.branchId && actor.branchId !== input.branchId) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Admins can only add doctors to their assigned branch');
  }

  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user || user.roleName !== UserRole.DOCTOR) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'User must exist and have DOCTOR role');
  }

  const doctor = await prisma.doctor.create({
    data: {
      userId: input.userId,
      branchId: input.branchId,
      specialization: input.specialization,
      qualification: input.qualification,
      licenseNumber: input.licenseNumber,
      consultationFee: new Prisma.Decimal(input.consultationFee),
      avgConsultMinutes: input.avgConsultMinutes ?? 15,
      bio: input.bio,
    },
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      branch: { select: { id: true, name: true, code: true } },
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'DOCTOR_CREATED',
    entityType: 'Doctor',
    entityId: doctor.id,
    branchId: doctor.branchId,
  });

  return doctor;
};

export const listDoctors = async (query: Record<string, unknown>, actor: AuthUser) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);

  const where: Prisma.DoctorWhereInput = { deletedAt: null };
  if (actor.role !== UserRole.SUPER_ADMIN && actor.role !== UserRole.PATIENT && actor.branchId) {
    where.branchId = actor.branchId;
  } else if (typeof query.branchId === 'string') {
    where.branchId = query.branchId;
  }

  if (typeof query.specialization === 'string') {
    where.specialization = { contains: query.specialization, mode: 'insensitive' };
  }
  if (typeof query.status === 'string') {
    where.status = query.status as DoctorStatus;
  }

  const [items, total] = await Promise.all([
    prisma.doctor.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
        branch: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.doctor.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getDoctorById = async (id: string) => {
  const doctor = await prisma.doctor.findFirst({
    where: { id, deletedAt: null },
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      branch: { select: { id: true, name: true, code: true } },
      schedules: { where: { isActive: true } },
    },
  });
  if (!doctor) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Doctor not found');
  }

  const appointmentStats = await prisma.appointment.groupBy({
    by: ['status'],
    where: { doctorId: id, deletedAt: null },
    _count: { _all: true },
  });

  return { ...doctor, appointmentStats };
};

export const updateDoctor = async (
  id: string,
  data: Record<string, unknown>,
  actor: AuthUser
) => {
  const existing = await getDoctorById(id);
  if (actor.role === UserRole.ADMIN && actor.branchId && existing.branchId !== actor.branchId) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Cannot update doctor from another branch');
  }

  const updateData: Prisma.DoctorUpdateInput = { ...data };
  if (typeof data.consultationFee === 'number') {
    updateData.consultationFee = new Prisma.Decimal(data.consultationFee);
  }

  const updated = await prisma.doctor.update({
    where: { id },
    data: updateData,
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true } },
      branch: { select: { id: true, name: true, code: true } },
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'DOCTOR_UPDATED',
    entityType: 'Doctor',
    entityId: id,
    branchId: updated.branchId,
  });

  return updated;
};

export const deleteDoctor = async (id: string, actor: AuthUser) => {
  const existing = await getDoctorById(id);
  if (actor.role === UserRole.ADMIN && actor.branchId && existing.branchId !== actor.branchId) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Cannot delete doctor from another branch');
  }

  await prisma.doctor.update({
    where: { id },
    data: { deletedAt: new Date(), status: DoctorStatus.INACTIVE },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'DOCTOR_DELETED',
    entityType: 'Doctor',
    entityId: id,
    branchId: existing.branchId,
  });
};

export const getDoctorSchedules = async (id: string) => {
  await getDoctorById(id);
  return prisma.doctorSchedule.findMany({
    where: { doctorId: id, isActive: true },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });
};

export const getDoctorAppointments = async (id: string, actor: AuthUser) => {
  const doctor = await getDoctorById(id);
  if (actor.role === UserRole.DOCTOR && doctor.userId !== actor.id) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Doctors can only view their own appointments');
  }

  return prisma.appointment.findMany({
    where: { doctorId: id, deletedAt: null },
    include: {
      patient: { select: { id: true, registrationNumber: true, firstName: true, lastName: true, phone: true } },
      branch: { select: { id: true, name: true } },
    },
    orderBy: { scheduledStart: 'asc' },
  });
};

export const getDoctorAvailability = async (id: string, dateStr?: string) => {
  await getDoctorById(id);
  const targetDate = dateStr ? new Date(dateStr) : new Date();
  if (isNaN(targetDate.getTime())) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid date parameter');
  }

  const dayOfWeek = getDhakaDayOfWeek(targetDate);
  const dateOnly = new Date(Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate()));

  const exception = await prisma.doctorSchedule.findFirst({
    where: { doctorId: id, exceptionDate: dateOnly, isActive: true },
  });

  if (exception?.isUnavailable) {
    return { date: dateOnly.toISOString().split('T')[0], available: false, reason: exception.notes || 'Unavailable', schedules: [] };
  }

  const schedules = exception
    ? [exception]
    : await prisma.doctorSchedule.findMany({
        where: { doctorId: id, dayOfWeek, isActive: true, exceptionDate: null },
      });

  const startOfDay = new Date(dateOnly);
  const endOfDay = new Date(dateOnly.getTime() + 24 * 60 * 60 * 1000);

  const bookedAppointments = await prisma.appointment.findMany({
    where: {
      doctorId: id,
      scheduledStart: { gte: startOfDay, lt: endOfDay },
      status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
      deletedAt: null,
    },
    select: { scheduledStart: true, scheduledEnd: true },
  });

  return {
    date: dateOnly.toISOString().split('T')[0],
    available: schedules.length > 0,
    schedules,
    bookedSlots: bookedAppointments,
  };
};

