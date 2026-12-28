import { prisma } from '../../config/database';
import { AuthUser } from '../../types/express';
import { UserRole } from '@prisma/client';
import { getDhakaDateOnly } from '../../utils/timezone';

const getBranchFilter = (query: Record<string, unknown>, actor: AuthUser) => {
  if (actor.role !== UserRole.SUPER_ADMIN && actor.branchId) {
    return actor.branchId;
  }
  return typeof query.branchId === 'string' ? query.branchId : undefined;
};

export const getOverview = async (query: Record<string, unknown>, actor: AuthUser) => {
  const branchId = getBranchFilter(query, actor);
  const today = getDhakaDateOnly(new Date());
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

  const [
    totalPatients,
    todaysAppointments,
    completedAppointments,
    pendingAppointments,
    availableDoctors,
    pendingLabTests,
    approvedReports,
    revenueAgg,
  ] = await Promise.all([
    prisma.patient.count({ where: { deletedAt: null } }),
    prisma.appointment.count({
      where: {
        ...(branchId ? { branchId } : {}),
        scheduledStart: { gte: today, lt: tomorrow },
        deletedAt: null,
      },
    }),
    prisma.appointment.count({
      where: {
        ...(branchId ? { branchId } : {}),
        status: 'COMPLETED',
        deletedAt: null,
      },
    }),
    prisma.appointment.count({
      where: {
        ...(branchId ? { branchId } : {}),
        status: { in: ['PENDING', 'CONFIRMED'] },
        deletedAt: null,
      },
    }),
    prisma.doctor.count({
      where: {
        ...(branchId ? { branchId } : {}),
        status: 'ACTIVE',
        deletedAt: null,
      },
    }),
    prisma.testOrder.count({
      where: {
        ...(branchId ? { branchId } : {}),
        status: { in: ['CREATED', 'SAMPLE_COLLECTED', 'PROCESSING'] },
      },
    }),
    prisma.medicalReport.count({
      where: { status: { in: ['APPROVED', 'DELIVERED'] } },
    }),
    prisma.invoice.aggregate({
      where: branchId ? { branchId } : {},
      _sum: { paidAmount: true, dueAmount: true },
    }),
  ]);

  return {
    totalPatients,
    todaysAppointments,
    completedAppointments,
    pendingAppointments,
    availableDoctors,
    pendingLabTests,
    approvedReports,
    totalRevenue: revenueAgg._sum.paidAmount ?? 0,
    outstandingPayments: revenueAgg._sum.dueAmount ?? 0,
  };
};

export const getPatientStats = async () => {
  const [total, byGender] = await Promise.all([
    prisma.patient.count({ where: { deletedAt: null } }),
    prisma.patient.groupBy({
      by: ['gender'],
      where: { deletedAt: null },
      _count: { _all: true },
    }),
  ]);
  return { total, byGender };
};

export const getAppointmentStats = async (query: Record<string, unknown>, actor: AuthUser) => {
  const branchId = getBranchFilter(query, actor);
  return prisma.appointment.groupBy({
    by: ['status'],
    where: { ...(branchId ? { branchId } : {}), deletedAt: null },
    _count: { _all: true },
  });
};

export const getDoctorStats = async (query: Record<string, unknown>, actor: AuthUser) => {
  const branchId = getBranchFilter(query, actor);
  return prisma.doctor.groupBy({
    by: ['status'],
    where: { ...(branchId ? { branchId } : {}), deletedAt: null },
    _count: { _all: true },
  });
};

export const getLaboratoryStats = async (query: Record<string, unknown>, actor: AuthUser) => {
  const branchId = getBranchFilter(query, actor);
  return prisma.testOrder.groupBy({
    by: ['status'],
    where: branchId ? { branchId } : {},
    _count: { _all: true },
  });
};

export const getRevenueStats = async (query: Record<string, unknown>, actor: AuthUser) => {
  const branchId = getBranchFilter(query, actor);
  const [invoiceAgg, byMethod] = await Promise.all([
    prisma.invoice.aggregate({
      where: branchId ? { branchId } : {},
      _sum: { totalAmount: true, paidAmount: true, dueAmount: true, discountAmount: true },
    }),
    prisma.payment.groupBy({
      by: ['method'],
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ]);
  return { summary: invoiceAgg._sum, byPaymentMethod: byMethod };
};

export const getBranchPerformance = async () => {
  const branches = await prisma.branch.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      code: true,
      _count: {
        select: {
          doctors: true,
          appointments: true,
          testOrders: true,
          invoices: true,
        },
      },
    },
  });
  return branches;
};

