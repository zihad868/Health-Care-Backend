import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { DayOfWeek, Prisma } from '@prisma/client';
import { AuthUser } from '../../types/express';
import { createAuditLog } from '../audit/audit.helper';
import { getDoctorAvailability } from '../doctors/doctors.service';

export const createSchedule = async (
  input: {
    doctorId: string;
    branchId: string;
    dayOfWeek?: DayOfWeek;
    exceptionDate?: string;
    isUnavailable?: boolean;
    startTime: string;
    endTime: string;
    slotDuration?: number;
    notes?: string;
  },
  actor: AuthUser
) => {
  if (input.startTime >= input.endTime && !input.isUnavailable) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'startTime must be before endTime');
  }
  if (!input.dayOfWeek && !input.exceptionDate) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Either dayOfWeek or exceptionDate is required');
  }

  const exceptionDateObj = input.exceptionDate ? new Date(input.exceptionDate) : null;

  // Prevent overlapping schedules for the same doctor
  const overlapWhere: Prisma.DoctorScheduleWhereInput = {
    doctorId: input.doctorId,
    isActive: true,
    ...(exceptionDateObj
      ? { exceptionDate: exceptionDateObj }
      : { dayOfWeek: input.dayOfWeek, exceptionDate: null }),
    AND: [
      { startTime: { lt: input.endTime } },
      { endTime: { gt: input.startTime } },
    ],
  };

  const overlapping = await prisma.doctorSchedule.findFirst({ where: overlapWhere });
  if (overlapping && !input.isUnavailable) {
    throw new ApiError(httpStatus.CONFLICT, 'Schedule overlaps with an existing schedule for this doctor');
  }

  const schedule = await prisma.doctorSchedule.create({
    data: {
      doctorId: input.doctorId,
      branchId: input.branchId,
      dayOfWeek: input.dayOfWeek ?? null,
      exceptionDate: exceptionDateObj,
      isUnavailable: input.isUnavailable ?? false,
      startTime: input.startTime,
      endTime: input.endTime,
      slotDuration: input.slotDuration ?? 15,
      notes: input.notes,
    },
  });

  // Identify affected confirmed/pending appointments if marking unavailable
  let affectedAppointments: { id: string; patientId: string; scheduledStart: Date }[] = [];
  if (input.isUnavailable && exceptionDateObj) {
    const startOfDay = new Date(Date.UTC(exceptionDateObj.getUTCFullYear(), exceptionDateObj.getUTCMonth(), exceptionDateObj.getUTCDate()));
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
    affectedAppointments = await prisma.appointment.findMany({
      where: {
        doctorId: input.doctorId,
        scheduledStart: { gte: startOfDay, lt: endOfDay },
        status: { in: ['PENDING', 'CONFIRMED'] },
        deletedAt: null,
      },
      select: { id: true, patientId: true, scheduledStart: true },
    });
  }

  await createAuditLog({
    userId: actor.id,
    action: 'SCHEDULE_CREATED',
    entityType: 'DoctorSchedule',
    entityId: schedule.id,
    branchId: schedule.branchId,
    metadata: { affectedAppointmentsCount: affectedAppointments.length },
  });

  return { schedule, affectedAppointments };
};

export const listSchedules = async (query: Record<string, unknown>) => {
  const where: Prisma.DoctorScheduleWhereInput = { isActive: true };
  if (typeof query.doctorId === 'string') where.doctorId = query.doctorId;
  if (typeof query.branchId === 'string') where.branchId = query.branchId;
  if (typeof query.dayOfWeek === 'string') where.dayOfWeek = query.dayOfWeek as DayOfWeek;

  return prisma.doctorSchedule.findMany({
    where,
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
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });
};

export const getScheduleById = async (id: string) => {
  const schedule = await prisma.doctorSchedule.findUnique({
    where: { id },
    include: {
      doctor: { select: { id: true, specialization: true } },
      branch: { select: { id: true, name: true } },
    },
  });
  if (!schedule) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Schedule not found');
  }
  return schedule;
};

export const updateSchedule = async (
  id: string,
  data: Record<string, unknown>,
  actor: AuthUser
) => {
  const existing = await getScheduleById(id);

  const updated = await prisma.doctorSchedule.update({
    where: { id },
    data,
  });

  // Identify upcoming affected appointments
  const affectedAppointments = await prisma.appointment.findMany({
    where: {
      doctorId: existing.doctorId,
      scheduledStart: { gte: new Date() },
      status: { in: ['PENDING', 'CONFIRMED'] },
      deletedAt: null,
    },
    select: {
      id: true,
      appointmentNumber: true,
      scheduledStart: true,
      patient: { select: { id: true, firstName: true, lastName: true, phone: true } },
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'SCHEDULE_UPDATED',
    entityType: 'DoctorSchedule',
    entityId: id,
    branchId: existing.branchId,
  });

  return { schedule: updated, affectedAppointments };
};

export const deleteSchedule = async (id: string, actor: AuthUser) => {
  const existing = await getScheduleById(id);
  await prisma.doctorSchedule.update({
    where: { id },
    data: { isActive: false },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'SCHEDULE_DELETED',
    entityType: 'DoctorSchedule',
    entityId: id,
    branchId: existing.branchId,
  });
};

export const checkAvailability = async (doctorId: string, date?: string) => {
  if (!doctorId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'doctorId query parameter is required');
  }
  return getDoctorAvailability(doctorId, date);
};

