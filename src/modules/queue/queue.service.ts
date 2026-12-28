import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { AuthUser } from '../../types/express';
import { AppointmentStatus, QueueStatus, UserRole } from '@prisma/client';
import { getDhakaDateOnly } from '../../utils/timezone';
import { emitToRoom } from '../../config/socket';
import { createAuditLog } from '../audit/audit.helper';

const ALLOWED_TRANSITIONS: Record<QueueStatus, QueueStatus[]> = {
  WAITING: [QueueStatus.CALLED, QueueStatus.SKIPPED, QueueStatus.CANCELLED],
  CALLED: [QueueStatus.IN_CONSULTATION, QueueStatus.COMPLETED, QueueStatus.SKIPPED],
  IN_CONSULTATION: [QueueStatus.COMPLETED],
  SKIPPED: [QueueStatus.CALLED, QueueStatus.WAITING, QueueStatus.CANCELLED],
  COMPLETED: [],
  CANCELLED: [],
};

const emitQueueEvent = (
  branchId: string,
  doctorId: string,
  patientId: string,
  event: string,
  payload: unknown
) => {
  emitToRoom(`queue:${branchId}:${doctorId}`, event, payload);
  emitToRoom(`branch:${branchId}`, event, payload);
  emitToRoom(`patient:${patientId}`, event, payload);
};

export const checkIn = async (
  input: { appointmentId?: string; patientId: string; doctorId: string; branchId: string },
  actor: AuthUser
) => {
  const serviceDate = getDhakaDateOnly(new Date());

  const token = await prisma.$transaction(async (tx) => {
    // Lock doctor row to prevent simultaneous check-ins generating duplicate serial numbers
    await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${input.doctorId} FOR UPDATE`;

    if (input.appointmentId) {
      const existingToken = await tx.queueToken.findUnique({
        where: { appointmentId: input.appointmentId },
      });
      if (existingToken) {
        throw new ApiError(httpStatus.CONFLICT, 'Appointment is already checked in');
      }
      await tx.appointment.update({
        where: { id: input.appointmentId },
        data: { status: AppointmentStatus.CHECKED_IN },
      });
    }

    const lastToken = await tx.queueToken.findFirst({
      where: {
        doctorId: input.doctorId,
        branchId: input.branchId,
        serviceDate,
      },
      orderBy: { serialNumber: 'desc' },
    });

    const serialNumber = (lastToken?.serialNumber ?? 0) + 1;
    const tokenNumber = `Q-${String(serialNumber).padStart(3, '0')}`;

    const created = await tx.queueToken.create({
      data: {
        tokenNumber,
        serialNumber,
        serviceDate,
        appointmentId: input.appointmentId,
        patientId: input.patientId,
        doctorId: input.doctorId,
        branchId: input.branchId,
        status: QueueStatus.WAITING,
      },
      include: {
        patient: { select: { id: true, firstName: true, lastName: true, registrationNumber: true } },
        doctor: {
          select: {
            id: true,
            avgConsultMinutes: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });

    await createAuditLog(
      {
        userId: actor.id,
        action: 'QUEUE_CHECK_IN',
        entityType: 'QueueToken',
        entityId: created.id,
        branchId: created.branchId,
      },
      tx
    );

    return created;
  });

  emitQueueEvent(token.branchId, token.doctorId, token.patientId, 'queue:joined', token);
  emitQueueEvent(token.branchId, token.doctorId, token.patientId, 'queue:updated', token);
  return token;
};

export const listQueue = async (query: Record<string, unknown>, actor: AuthUser) => {
  const serviceDate = query.date ? getDhakaDateOnly(new Date(query.date as string)) : getDhakaDateOnly(new Date());

  const where: Record<string, unknown> = { serviceDate };
  if (actor.role !== UserRole.SUPER_ADMIN && actor.branchId) {
    where.branchId = actor.branchId;
  } else if (typeof query.branchId === 'string') {
    where.branchId = query.branchId;
  }
  if (typeof query.doctorId === 'string') {
    where.doctorId = query.doctorId;
  }
  if (typeof query.status === 'string') {
    where.status = query.status as QueueStatus;
  }

  return prisma.queueToken.findMany({
    where,
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, registrationNumber: true } },
      doctor: {
        select: {
          id: true,
          specialization: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
    },
    orderBy: { serialNumber: 'asc' },
  });
};

export const getQueueById = async (id: string) => {
  const token = await prisma.queueToken.findUnique({
    where: { id },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true } },
      doctor: {
        select: {
          id: true,
          avgConsultMinutes: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
    },
  });
  if (!token) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Queue token not found');
  }
  return token;
};

export const getMyQueueStatus = async (actor: AuthUser) => {
  const patient = await prisma.patient.findUnique({ where: { userId: actor.id } });
  if (!patient) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Patient profile not found');
  }

  const serviceDate = getDhakaDateOnly(new Date());
  const myToken = await prisma.queueToken.findFirst({
    where: {
      patientId: patient.id,
      serviceDate,
      status: { in: [QueueStatus.WAITING, QueueStatus.CALLED, QueueStatus.IN_CONSULTATION] },
    },
    include: {
      doctor: {
        select: {
          id: true,
          avgConsultMinutes: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!myToken) {
    return { activeToken: null, patientsAhead: 0, estimatedWaitMinutes: 0, currentServing: null };
  }

  const [patientsAhead, currentServing] = await Promise.all([
    prisma.queueToken.count({
      where: {
        doctorId: myToken.doctorId,
        branchId: myToken.branchId,
        serviceDate,
        status: QueueStatus.WAITING,
        serialNumber: { lt: myToken.serialNumber },
      },
    }),
    prisma.queueToken.findFirst({
      where: {
        doctorId: myToken.doctorId,
        branchId: myToken.branchId,
        serviceDate,
        status: { in: [QueueStatus.CALLED, QueueStatus.IN_CONSULTATION] },
      },
      orderBy: { calledAt: 'desc' },
      select: { tokenNumber: true, serialNumber: true },
    }),
  ]);

  const estimatedWaitMinutes = patientsAhead * (myToken.doctor.avgConsultMinutes || 15);

  return {
    activeToken: myToken,
    patientsAhead,
    estimatedWaitMinutes,
    currentServing,
  };
};

const transitionQueueStatus = async (
  id: string,
  targetStatus: QueueStatus,
  event: string,
  extraData: Record<string, unknown> = {}
) => {
  const token = await getQueueById(id);
  const allowed = ALLOWED_TRANSITIONS[token.status];
  if (!allowed.includes(targetStatus)) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Invalid queue transition from ${token.status} to ${targetStatus}`
    );
  }

  const updated = await prisma.queueToken.update({
    where: { id },
    data: { status: targetStatus, ...extraData },
  });

  emitQueueEvent(updated.branchId, updated.doctorId, updated.patientId, event, updated);
  emitQueueEvent(updated.branchId, updated.doctorId, updated.patientId, 'queue:updated', updated);
  return updated;
};

export const callNext = async (id: string) =>
  transitionQueueStatus(id, QueueStatus.CALLED, 'queue:called', { calledAt: new Date() });

export const completeToken = async (id: string) =>
  transitionQueueStatus(id, QueueStatus.COMPLETED, 'queue:completed', { completedAt: new Date() });

export const skipToken = async (id: string) =>
  transitionQueueStatus(id, QueueStatus.SKIPPED, 'queue:skipped');

export const recallToken = async (id: string) =>
  transitionQueueStatus(id, QueueStatus.CALLED, 'queue:called', { calledAt: new Date() });

export const getDoctorQueue = async (doctorId: string) => {
  const serviceDate = getDhakaDateOnly(new Date());
  return prisma.queueToken.findMany({
    where: { doctorId, serviceDate },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, registrationNumber: true } },
    },
    orderBy: { serialNumber: 'asc' },
  });
};

