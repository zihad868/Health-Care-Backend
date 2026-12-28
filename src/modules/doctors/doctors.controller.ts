import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as doctorsService from './doctors.service';

export const createDoctor = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorsService.createDoctor(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Doctor created successfully', result);
});

export const listDoctors = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorsService.listDoctors(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Doctors fetched successfully', result.items, result.meta);
});

export const getDoctorById = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorsService.getDoctorById(req.params.id);
  sendResponse(res, httpStatus.OK, 'Doctor fetched successfully', result);
});

export const updateDoctor = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorsService.updateDoctor(req.params.id, req.body, req.user!);
  sendResponse(res, httpStatus.OK, 'Doctor updated successfully', result);
});

export const deleteDoctor = asyncHandler(async (req: Request, res: Response) => {
  await doctorsService.deleteDoctor(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Doctor deleted successfully');
});

export const getDoctorSchedules = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorsService.getDoctorSchedules(req.params.id);
  sendResponse(res, httpStatus.OK, 'Doctor schedules fetched successfully', result);
});

export const getDoctorAppointments = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorsService.getDoctorAppointments(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Doctor appointments fetched successfully', result);
});

export const getDoctorAvailability = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorsService.getDoctorAvailability(
    req.params.id,
    req.query.date as string | undefined
  );
  sendResponse(res, httpStatus.OK, 'Doctor availability fetched successfully', result);
});

