import httpStatus from 'http-status';
import { prisma } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { parsePagination } from '../../utils/pagination';
import { AuthUser } from '../../types/express';
import { Prisma, SampleStatus, TestOrderStatus, UserRole } from '@prisma/client';
import { createAuditLog } from '../audit/audit.helper';

export const createTestOrder = async (
  input: {
    patientId: string;
    serviceId: string;
    branchId: string;
    assignedTechId?: string;
    orderedByDoctorId?: string;
    notes?: string;
  },
  actor: AuthUser
) => {
  const orderNumber = `LAB-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const order = await prisma.testOrder.create({
    data: {
      orderNumber,
      patientId: input.patientId,
      serviceId: input.serviceId,
      branchId: input.branchId,
      assignedTechId: input.assignedTechId,
      orderedByDoctorId: input.orderedByDoctorId,
      notes: input.notes,
      status: TestOrderStatus.CREATED,
    },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, registrationNumber: true } },
      service: { select: { id: true, name: true, code: true } },
    },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'TEST_ORDER_CREATED',
    entityType: 'TestOrder',
    entityId: order.id,
    branchId: order.branchId,
  });

  return order;
};

export const listTestOrders = async (query: Record<string, unknown>, actor: AuthUser) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(query);

  const where: Prisma.TestOrderWhereInput = {};
  if (actor.role !== UserRole.SUPER_ADMIN && actor.branchId) {
    where.branchId = actor.branchId;
  } else if (typeof query.branchId === 'string') {
    where.branchId = query.branchId;
  }

  if (typeof query.status === 'string') {
    where.status = query.status as TestOrderStatus;
  }
  if (typeof query.patientId === 'string') {
    where.patientId = query.patientId;
  }

  const [items, total] = await Promise.all([
    prisma.testOrder.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        patient: { select: { id: true, firstName: true, lastName: true, registrationNumber: true } },
        service: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.testOrder.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getTestOrderById = async (id: string) => {
  const order = await prisma.testOrder.findUnique({
    where: { id },
    include: {
      patient: true,
      service: true,
      samples: true,
      testResults: true,
      medicalReport: true,
    },
  });
  if (!order) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Test order not found');
  }
  return order;
};

export const updateTestOrderStatus = async (
  id: string,
  status: TestOrderStatus,
  actor: AuthUser
) => {
  const order = await getTestOrderById(id);

  if (
    status === TestOrderStatus.APPROVED &&
    actor.role === UserRole.LAB_TECHNICIAN
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      'Lab technicians cannot approve final test orders'
    );
  }

  const updated = await prisma.testOrder.update({
    where: { id },
    data: { status },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'TEST_ORDER_STATUS_UPDATED',
    entityType: 'TestOrder',
    entityId: id,
    branchId: order.branchId,
    metadata: { from: order.status, to: status },
  });

  return updated;
};

export const createSample = async (
  input: { testOrderId: string; sampleType: string; notes?: string },
  actor: AuthUser
) => {
  const order = await getTestOrderById(input.testOrderId);
  const sampleCode = `SMP-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const sample = await prisma.$transaction(async (tx) => {
    const created = await tx.sample.create({
      data: {
        sampleCode,
        testOrderId: input.testOrderId,
        sampleType: input.sampleType,
        collectedBy: actor.id,
        collectedAt: new Date(),
        status: SampleStatus.COLLECTED,
        notes: input.notes,
      },
    });

    await tx.testOrder.update({
      where: { id: input.testOrderId },
      data: { status: TestOrderStatus.SAMPLE_COLLECTED },
    });

    return created;
  });

  await createAuditLog({
    userId: actor.id,
    action: 'SAMPLE_COLLECTED',
    entityType: 'Sample',
    entityId: sample.id,
    branchId: order.branchId,
  });

  return sample;
};

export const listSamples = async (query: Record<string, unknown>) => {
  const where: Prisma.SampleWhereInput = {};
  if (typeof query.testOrderId === 'string') where.testOrderId = query.testOrderId;
  if (typeof query.status === 'string') where.status = query.status as SampleStatus;

  return prisma.sample.findMany({
    where,
    include: {
      testOrder: { select: { id: true, orderNumber: true, patientId: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const updateSampleStatus = async (
  id: string,
  status: SampleStatus,
  notes: string | undefined,
  actor: AuthUser
) => {
  const sample = await prisma.sample.findUnique({ where: { id } });
  if (!sample) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Sample not found');
  }

  const updated = await prisma.sample.update({
    where: { id },
    data: { status, ...(notes !== undefined ? { notes } : {}) },
  });

  await createAuditLog({
    userId: actor.id,
    action: 'SAMPLE_STATUS_UPDATED',
    entityType: 'Sample',
    entityId: id,
    metadata: { status },
  });

  return updated;
};

export const createTestResult = async (
  input: {
    testOrderId: string;
    parameterName: string;
    value: string;
    unit?: string;
    referenceRange?: string;
    isAbnormal?: boolean;
    remarks?: string;
  },
  actor: AuthUser
) => {
  const order = await getTestOrderById(input.testOrderId);

  const result = await prisma.$transaction(async (tx) => {
    const created = await tx.testResult.create({
      data: {
        testOrderId: input.testOrderId,
        parameterName: input.parameterName,
        value: input.value,
        unit: input.unit,
        referenceRange: input.referenceRange,
        isAbnormal: input.isAbnormal ?? false,
        enteredBy: actor.id,
        remarks: input.remarks,
      },
    });

    await tx.testOrder.update({
      where: { id: input.testOrderId },
      data: { status: TestOrderStatus.RESULT_ENTERED },
    });

    return created;
  });

  await createAuditLog({
    userId: actor.id,
    action: 'TEST_RESULT_ENTERED',
    entityType: 'TestResult',
    entityId: result.id,
    branchId: order.branchId,
  });

  return result;
};

export const getTestResultById = async (id: string) => {
  const result = await prisma.testResult.findUnique({
    where: { id },
    include: { testOrder: true },
  });
  if (!result) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Test result not found');
  }
  return result;
};

export const updateTestResult = async (
  id: string,
  data: Record<string, unknown>,
  actor: AuthUser
) => {
  const existing = await getTestResultById(id);
  if (existing.approvedAt) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      'Cannot edit an approved test result without an amendment workflow'
    );
  }

  const updated = await prisma.testResult.update({
    where: { id },
    data,
  });

  await createAuditLog({
    userId: actor.id,
    action: 'TEST_RESULT_UPDATED',
    entityType: 'TestResult',
    entityId: id,
  });

  return updated;
};

