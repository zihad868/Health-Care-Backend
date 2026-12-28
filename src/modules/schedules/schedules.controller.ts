import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as schedulesService from './schedules.service';

export const createSchedule = asyncHandler(async (req: Request, res: Response) => {
  const result = await schedulesService.createSchedule(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Schedule created successfully', result);
});

export const listSchedules = asyncHandler(async (req: Request, res: Response) => {
  const result = await schedulesService.listSchedules(req.query as Record<string, unknown>);
  sendResponse(res, httpStatus.OK, 'Schedules fetched successfully', result);
});

export const getScheduleById = asyncHandler(async (req: Request, res: Response) => {
  const result = await schedulesService.getScheduleById(req.params.id);
  sendResponse(res, httpStatus.OK, 'Schedule fetched successfully', result);
});

export const updateSchedule = asyncHandler(async (req: Request, res: Response) => {
  const result = await schedulesService.updateSchedule(req.params.id, req.body, req.user!);
  sendResponse(res, httpStatus.OK, 'Schedule updated successfully', result);
});

export const deleteSchedule = asyncHandler(async (req: Request, res: Response) => {
  await schedulesService.deleteSchedule(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Schedule deleted successfully');
});

export const checkAvailability = asyncHandler(async (req: Request, res: Response) => {
  const result = await schedulesService.checkAvailability(
    req.query.doctorId as string,
    req.query.date as string | undefined
  );
  sendResponse(res, httpStatus.OK, 'Availability fetched successfully', result);
});

