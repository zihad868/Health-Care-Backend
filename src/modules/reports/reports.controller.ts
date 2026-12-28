import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as reportsService from './reports.service';

export const createReport = asyncHandler(async (req: Request, res: Response) => {
  const result = await reportsService.createReport(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Medical report created successfully', result);
});

export const listReports = asyncHandler(async (req: Request, res: Response) => {
  const result = await reportsService.listReports(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Medical reports fetched successfully', result.items, result.meta);
});

export const getReportById = asyncHandler(async (req: Request, res: Response) => {
  const result = await reportsService.getReportById(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Medical report fetched successfully', result);
});

export const getMyReports = asyncHandler(async (req: Request, res: Response) => {
  const result = await reportsService.getMyReports(req.user!);
  sendResponse(res, httpStatus.OK, 'My medical reports fetched successfully', result);
});

export const approveReport = asyncHandler(async (req: Request, res: Response) => {
  const result = await reportsService.approveReport(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Medical report approved successfully', result);
});

export const deliverReport = asyncHandler(async (req: Request, res: Response) => {
  const result = await reportsService.deliverReport(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Medical report delivered successfully', result);
});

export const downloadReport = asyncHandler(async (req: Request, res: Response) => {
  const report = await reportsService.getReportById(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Report download metadata', {
    reportNumber: report.reportNumber,
    status: report.status,
    summary: report.summary,
    results: report.testOrder.testResults,
  });
});

