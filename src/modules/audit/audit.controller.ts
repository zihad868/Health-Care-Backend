import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as auditService from './audit.service';

export const listAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const result = await auditService.listAuditLogs(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Audit logs fetched successfully', result.items, result.meta);
});

export const getAuditLogById = asyncHandler(async (req: Request, res: Response) => {
  const result = await auditService.getAuditLogById(req.params.id);
  sendResponse(res, httpStatus.OK, 'Audit log fetched successfully', result);
});

