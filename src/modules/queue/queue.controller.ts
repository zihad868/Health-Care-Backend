import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as queueService from './queue.service';

export const checkIn = asyncHandler(async (req: Request, res: Response) => {
  const result = await queueService.checkIn(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Checked in successfully', result);
});

export const listQueue = asyncHandler(async (req: Request, res: Response) => {
  const result = await queueService.listQueue(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Queue fetched successfully', result);
});

export const getQueueById = asyncHandler(async (req: Request, res: Response) => {
  const result = await queueService.getQueueById(req.params.id);
  sendResponse(res, httpStatus.OK, 'Queue token fetched successfully', result);
});

export const getMyQueueStatus = asyncHandler(async (req: Request, res: Response) => {
  const result = await queueService.getMyQueueStatus(req.user!);
  sendResponse(res, httpStatus.OK, 'My queue status fetched successfully', result);
});

export const callToken = asyncHandler(async (req: Request, res: Response) => {
  const result = await queueService.callNext(req.params.id);
  sendResponse(res, httpStatus.OK, 'Patient called', result);
});

export const completeToken = asyncHandler(async (req: Request, res: Response) => {
  const result = await queueService.completeToken(req.params.id);
  sendResponse(res, httpStatus.OK, 'Queue token completed', result);
});

export const skipToken = asyncHandler(async (req: Request, res: Response) => {
  const result = await queueService.skipToken(req.params.id);
  sendResponse(res, httpStatus.OK, 'Queue token skipped', result);
});

export const recallToken = asyncHandler(async (req: Request, res: Response) => {
  const result = await queueService.recallToken(req.params.id);
  sendResponse(res, httpStatus.OK, 'Queue token recalled', result);
});

export const getDoctorQueue = asyncHandler(async (req: Request, res: Response) => {
  const result = await queueService.getDoctorQueue(req.params.doctorId);
  sendResponse(res, httpStatus.OK, 'Doctor queue fetched successfully', result);
});

