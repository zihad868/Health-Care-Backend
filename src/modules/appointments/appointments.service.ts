import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { AppointmentStatus, Prisma, UserRole } from '@prisma/client';
import { createAuditLog } from '../audit/audit.helper';
import { getDhakaDateOnly, getDhakaDayOfWeek, getDhakaHHmm } from '../../utils/timezone';
import { emitToRoom } from '../../config/socket';

const verifyDoctorScheduleAndOverlap = async (
  tx: Prisma.TransactionClient,
  doctorId: string,
  branchId: string,
  start: Date,
  end: Date,
  excludeAppointmentId?: string
) => {
  // Lock the doctor row to serialize concurrent bookings for this doctor
  await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${doctorId} FOR UPDATE`;

  const doctor = await tx.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor || doctor.deletedAt || doctor.status !== 'ACTIVE') {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Doctor is not available');
  }
  if (doctor.branchId !== branchId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Doctor does not belong to the selected branch');
  }

  const dhakaDateOnly = getDhakaDateOnly(start);
  const dayOfWeek = getDhakaDayOfWeek(start);
  const startHHmm = getDhakaHHmm(start);
  const endHHmm = getDhakaHHmm(end);

  const exception = await tx.doctorSchedule.findFirst({
    where: { doctorId, exceptionDate: dhakaDateOnly, isActive: true },
  });

  if (exception?.isUnavailable) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Doctor is unavailable on this date');
  }

  const matchingSchedule = exception
    ? exception.startTime <= startHHmm && exception.endTime >= endHHmm
    : await tx.doctorSchedule.findFirst({
        where: {
          doctorId,
          branchId,
          dayOfWeek,
          isActive: true,
          exceptionDate: null,
          startTime: { lte: startHHmm },
          endTime: { gte: endHHmm },
        },
      });

  if (!matchingSchedule) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Requested time is outside doctor available schedule hours');
  }

  const overlapping = await tx.appointment.findFirst({
    where: {
      doctorId,
      deletedAt: null,
      status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      AND: [{ scheduledStart: { lt: end } }, { scheduledEnd: { gt: start } }],
    },
  });

  if (overlapping) {
    throw new ApiError(httpStatus.CONFLICT, 'Doctor already has an appointment in this time slot');
  }
};

export const createAppointment = async (
  input: {
    patientId: string;
    doctorId: string;
    branchId: string;
    scheduledStart: string;
    scheduledEnd?: string;
    reason?: string;
  },
  actor: AuthUser
) => {
  const start = new Date(input.scheduledStart);
  if (isNaN(start.getTime()) || start < new Date()) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'scheduledStart must be a valid future datetime');
  }

  const doctor = await prisma.doctor.findUnique({ where: { id: input.doctorId } });
  if (!doctor) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Doctor not found');
  }

  const end = input.scheduledEnd
    ? new Date(input.scheduledEnd)
    : new Date(start.getTime() + doctor.avgConsultMinutes * 60 * 1000);

  if (end <= start) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'scheduledEnd must be after scheduledStart');
  }

  const appointmentNumber = `APT-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const appointment = await prisma.$transaction(async (tx) => {
    await verifyDoctorScheduleAndOverlap(tx, input.doctorId, input.branchId, start, end);

    const created = await tx.appointment.create({
      data: {
        appointmentNumber,
        patientId: input.patientId,
        doctorId: input.doctorId,
        branchId: input.branchId,
        scheduledStart: start,
        scheduledEnd: end,
        reason: input.reason,
        status: AppointmentStatus.PENDING,
      },
      include: {
        patient: { select: { id: true, firstName: true, lastName: true, phone: true } },
        doctor: {
          select: {
            id: true,
            specialization: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    await createAuditLog(
      {
        userId: actor.id,
        action: 'APPOINTMENT_CREATED',
        entityType: 'Appointment',
        entityId: created.id,
        branchId: created.branchId,
      },
      tx
    );

    return created;
  });

  emitToRoom(`branch:${appointment.branchId}`, 'appointment:updated', appointment);
  return appointment;
};

export const listAppointments = async (query: Record<string, unknown>, actor: AuthUser) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);

  const where: Prisma.AppointmentWhereInput = { deletedAt: null };
  if (actor.role !== UserRole.SUPER_ADMIN && actor.role !== UserRole.PATIENT && actor.branchId) {
    where.branchId = actor.branchId;
  } else if (typeof query.branchId === 'string') {
    where.branchId = query.branchId;
  }

  if (actor.role === UserRole.PATIENT) {
    const patient = await prisma.patient.findUnique({ where: { userId: actor.id } });
    where.patientId = patient?.id ?? 'none';
  } else if (actor.role === UserRole.DOCTOR) {
    const doctor = await prisma.doctor.findUnique({ where: { userId: actor.id } });
    where.doctorId = doctor?.id ?? 'none';
  }

  if (typeof query.status === 'string') {
    where.status = query.status as AppointmentStatus;
  }
  if (typeof query.doctorId === 'string' && actor.role !== UserRole.DOCTOR) {
    where.doctorId = query.doctorId;
  }

  const [items, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        patient: { select: { id: true, registrationNumber: true, firstName: true, lastName: true, phone: true } },
        doctor: {
          select: {
            id: true,
            specialization: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
        branch: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.appointment.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getAppointmentById = async (id: string, actor: AuthUser) => {
  const appointment = await prisma.appointment.findFirst({
    where: { id, deletedAt: null },
    include: {
      patient: true,
      doctor: { include: { user: { select: { firstName: true, lastName: true } } } },
      branch: true,
      queueToken: true,
    },
  });

  if (!appointment) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Appointment not found');
  }

  if (actor.role === UserRole.PATIENT && appointment.patient.userId !== actor.id) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Access denied');
  }

  return appointment;
};

export const updateAppointment = async (
  id: string,
  data: { consultationNotes?: string; reason?: string },
  actor: AuthUser
) => {
  const existing = await getAppointmentById(id, actor);
  const updated = await prisma.appointment.update({
    where: { id },
    data,
  });

  await createAuditLog({
    userId: actor.id,
    action: 'APPOINTMENT_UPDATED',
    entityType: 'Appointment',
    entityId: id,
    branchId: existing.branchId,
  });

  return updated;
};

export const cancelAppointment = async (
  id: string,
  cancellationReason: string | undefined,
  actor: AuthUser
) => {
  const existing = await getAppointmentById(id, actor);
  if (['COMPLETED', 'CANCELLED'].includes(existing.status)) {
    throw new ApiError(httpStatus.BAD_REQUEST, `Cannot cancel appointment in ${existing.status} status`);
  }

  const updated = await prisma.appointment.update({
    where: { id },
    data: {
      status: AppointmentStatus.CANCELLED,
      cancellationReason,
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'APPOINTMENT_CANCELLED',
    entityType: 'Appointment',
    entityId: id,
    branchId: existing.branchId,
  });

  emitToRoom(`branch:${existing.branchId}`, 'appointment:updated', updated);
  return updated;
};

export const rescheduleAppointment = async (
  id: string,
  scheduledStart: string,
  scheduledEnd: string | undefined,
  actor: AuthUser
) => {
  const existing = await getAppointmentById(id, actor);
  if (['COMPLETED', 'CANCELLED'].includes(existing.status)) {
    throw new ApiError(httpStatus.BAD_REQUEST, `Cannot reschedule appointment in ${existing.status} status`);
  }

  const start = new Date(scheduledStart);
  const end = scheduledEnd
    ? new Date(scheduledEnd)
    : new Date(start.getTime() + existing.doctor.avgConsultMinutes * 60 * 1000);

  const updated = await prisma.$transaction(async (tx) => {
    await verifyDoctorScheduleAndOverlap(tx, existing.doctorId, existing.branchId, start, end, id);

    const res = await tx.appointment.update({
      where: { id },
      data: {
        scheduledStart: start,
        scheduledEnd: end,
        status: AppointmentStatus.RESCHEDULED,
      },
    });

    await createAuditLog(
      {
        userId: actor.id,
        action: 'APPOINTMENT_RESCHEDULED',
        entityType: 'Appointment',
        entityId: id,
        branchId: existing.branchId,
      },
      tx
    );

    return res;
  });

  emitToRoom(`branch:${existing.branchId}`, 'appointment:updated', updated);
  return updated;
};

export const confirmAppointment = async (id: string, actor: AuthUser) => {
  const existing = await getAppointmentById(id, actor);
  const updated = await prisma.appointment.update({
    where: { id },
    data: { status: AppointmentStatus.CONFIRMED },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'APPOINTMENT_CONFIRMED',
    entityType: 'Appointment',
    entityId: id,
    branchId: existing.branchId,
  });

  emitToRoom(`branch:${existing.branchId}`, 'appointment:updated', updated);
  return updated;
};

export const completeAppointment = async (id: string, actor: AuthUser) => {
  const existing = await getAppointmentById(id, actor);
  const updated = await prisma.appointment.update({
    where: { id },
    data: { status: AppointmentStatus.COMPLETED },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'APPOINTMENT_COMPLETED',
    entityType: 'Appointment',
    entityId: id,
    branchId: existing.branchId,
  });

  emitToRoom(`branch:${existing.branchId}`, 'appointment:updated', updated);
  return updated;
};

export const getMyAppointments = async (actor: AuthUser) => {
  if (actor.role === UserRole.PATIENT) {
    const patient = await prisma.patient.findUnique({ where: { userId: actor.id } });
    if (!patient) return [];
    return prisma.appointment.findMany({
      where: { patientId: patient.id, deletedAt: null },
      include: {
        doctor: { include: { user: { select: { firstName: true, lastName: true } } } },
        branch: { select: { id: true, name: true } },
      },
      orderBy: { scheduledStart: 'desc' },
    });
  }

  if (actor.role === UserRole.DOCTOR) {
    const doctor = await prisma.doctor.findUnique({ where: { userId: actor.id } });
    if (!doctor) return [];
    return prisma.appointment.findMany({
      where: { doctorId: doctor.id, deletedAt: null },
      include: {
        patient: { select: { id: true, firstName: true, lastName: true, phone: true } },
        branch: { select: { id: true, name: true } },
      },
      orderBy: { scheduledStart: 'asc' },
    });
  }

  return [];
};

