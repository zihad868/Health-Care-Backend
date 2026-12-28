import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as dashboardService from './dashboard.service';

export const getOverview = asyncHandler(async (req: Request, res: Response) => {
  const result = await dashboardService.getOverview(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Dashboard overview fetched', result);
});

export const getPatients = asyncHandler(async (_req: Request, res: Response) => {
  const result = await dashboardService.getPatientStats();
  sendResponse(res, httpStatus.OK, 'Patient analytics fetched', result);
});

export const getAppointments = asyncHandler(async (req: Request, res: Response) => {
  const result = await dashboardService.getAppointmentStats(
    req.query as Record<string, unknown>,
    req.user!
  );
  sendResponse(res, httpStatus.OK, 'Appointment analytics fetched', result);
});

export const getDoctors = asyncHandler(async (req: Request, res: Response) => {
  const result = await dashboardService.getDoctorStats(
    req.query as Record<string, unknown>,
    req.user!
  );
  sendResponse(res, httpStatus.OK, 'Doctor analytics fetched', result);
});

export const getLaboratory = asyncHandler(async (req: Request, res: Response) => {
  const result = await dashboardService.getLaboratoryStats(
    req.query as Record<string, unknown>,
    req.user!
  );
  sendResponse(res, httpStatus.OK, 'Laboratory analytics fetched', result);
});

export const getRevenue = asyncHandler(async (req: Request, res: Response) => {
  const result = await dashboardService.getRevenueStats(
    req.query as Record<string, unknown>,
    req.user!
  );
  sendResponse(res, httpStatus.OK, 'Revenue analytics fetched', result);
});

export const getBranchPerformance = asyncHandler(async (_req: Request, res: Response) => {
  const result = await dashboardService.getBranchPerformance();
  sendResponse(res, httpStatus.OK, 'Branch performance fetched', result);
});

