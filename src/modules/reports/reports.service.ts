import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { Prisma, ReportStatus, TestOrderStatus, UserRole } from '@prisma/client';
import { createAuditLog } from '../audit/audit.helper';

export const createReport = async (
  input: { testOrderId: string; summary?: string; filePath?: string },
  actor: AuthUser
) => {
  const order = await prisma.testOrder.findUnique({ where: { id: input.testOrderId } });
  if (!order) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Test order not found');
  }

  const reportNumber = `RPT-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const report = await prisma.medicalReport.create({
    data: {
      reportNumber,
      testOrderId: input.testOrderId,
      patientId: order.patientId,
      summary: input.summary,
      filePath: input.filePath,
      status: ReportStatus.PENDING_APPROVAL,
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'REPORT_CREATED',
    entityType: 'MedicalReport',
    entityId: report.id,
    branchId: order.branchId,
  });

  return report;
};

export const listReports = async (query: Record<string, unknown>, actor: AuthUser) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);

  const where: Prisma.MedicalReportWhereInput = {};
  if (actor.role === UserRole.PATIENT) {
    const patient = await prisma.patient.findUnique({ where: { userId: actor.id } });
    where.patientId = patient?.id ?? 'none';
    where.status = { in: [ReportStatus.APPROVED, ReportStatus.DELIVERED] };
  } else if (typeof query.patientId === 'string') {
    where.patientId = query.patientId;
  }

  if (typeof query.status === 'string' && actor.role !== UserRole.PATIENT) {
    where.status = query.status as ReportStatus;
  }

  const [items, total] = await Promise.all([
    prisma.medicalReport.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        patient: { select: { id: true, firstName: true, lastName: true, registrationNumber: true } },
        testOrder: { select: { id: true, orderNumber: true, service: { select: { name: true } } } },
      },
    }),
    prisma.medicalReport.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getReportById = async (id: string, actor: AuthUser) => {
  const report = await prisma.medicalReport.findUnique({
    where: { id },
    include: {
      patient: true,
      testOrder: { include: { service: true, testResults: true } },
    },
  });
  if (!report) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Medical report not found');
  }

  if (actor.role === UserRole.PATIENT) {
    if (report.patient.userId !== actor.id) {
      throw new ApiError(httpStatus.FORBIDDEN, 'You can only view your own reports');
    }
    if (!['APPROVED', 'DELIVERED'].includes(report.status)) {
      throw new ApiError(httpStatus.FORBIDDEN, 'Report is not yet approved for patient viewing');
    }
  }

  return report;
};

export const getMyReports = async (actor: AuthUser) => {
  const patient = await prisma.patient.findUnique({ where: { userId: actor.id } });
  if (!patient) return [];

  return prisma.medicalReport.findMany({
    where: {
      patientId: patient.id,
      status: { in: [ReportStatus.APPROVED, ReportStatus.DELIVERED] },
    },
    include: {
      testOrder: { select: { id: true, orderNumber: true, service: { select: { name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const approveReport = async (id: string, actor: AuthUser) => {
  const report = await prisma.medicalReport.findUnique({
    where: { id },
    include: { testOrder: true },
  });
  if (!report) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Medical report not found');
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.medicalReport.update({
      where: { id },
      data: {
        status: ReportStatus.APPROVED,
        approvedBy: actor.id,
        approvedAt: now,
      },
    });

    await tx.testOrder.update({
      where: { id: report.testOrderId },
      data: { status: TestOrderStatus.APPROVED },
    });

    await tx.testResult.updateMany({
      where: { testOrderId: report.testOrderId, approvedAt: null },
      data: { approvedBy: actor.id, approvedAt: now },
    });

    return res;
  });

  await createAuditLog({
    userId: actor.id,
    action: 'REPORT_APPROVED',
    entityType: 'MedicalReport',
    entityId: id,
    branchId: report.testOrder.branchId,
  });

  return updated;
};

export const deliverReport = async (id: string, actor: AuthUser) => {
  const report = await prisma.medicalReport.findUnique({
    where: { id },
    include: { testOrder: true },
  });
  if (!report) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Medical report not found');
  }
  if (report.status !== ReportStatus.APPROVED) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Only approved reports can be delivered');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.medicalReport.update({
      where: { id },
      data: {
        status: ReportStatus.DELIVERED,
        deliveredAt: new Date(),
      },
    });

    await tx.testOrder.update({
      where: { id: report.testOrderId },
      data: { status: TestOrderStatus.DELIVERED },
    });

    return res;
  });

  await createAuditLog({
    userId: actor.id,
    action: 'REPORT_DELIVERED',
    entityType: 'MedicalReport',
    entityId: id,
    branchId: report.testOrder.branchId,
  });

  return updated;
};

