import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as labService from './laboratory.service';

export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.createTestOrder(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Test order created successfully', result);
});

export const listOrders = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.listTestOrders(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Test orders fetched successfully', result.items, result.meta);
});

export const getOrderById = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.getTestOrderById(req.params.id);
  sendResponse(res, httpStatus.OK, 'Test order fetched successfully', result);
});

export const updateOrderStatus = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.updateTestOrderStatus(req.params.id, req.body.status, req.user!);
  sendResponse(res, httpStatus.OK, 'Test order status updated', result);
});

export const createSample = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.createSample(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Sample recorded successfully', result);
});

export const listSamples = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.listSamples(req.query as Record<string, unknown>);
  sendResponse(res, httpStatus.OK, 'Samples fetched successfully', result);
});

export const updateSampleStatus = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.updateSampleStatus(
    req.params.id,
    req.body.status,
    req.body.notes,
    req.user!
  );
  sendResponse(res, httpStatus.OK, 'Sample status updated', result);
});

export const createResult = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.createTestResult(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Test result entered successfully', result);
});

export const getResultById = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.getTestResultById(req.params.id);
  sendResponse(res, httpStatus.OK, 'Test result fetched successfully', result);
});

export const updateResult = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.updateTestResult(req.params.id, req.body, req.user!);
  sendResponse(res, httpStatus.OK, 'Test result updated successfully', result);
});

