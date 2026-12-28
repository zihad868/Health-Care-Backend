import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as appointmentsService from './appointments.service';

export const createAppointment = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentsService.createAppointment(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Appointment booked successfully', result);
});

export const listAppointments = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentsService.listAppointments(
    req.query as Record<string, unknown>,
    req.user!
  );
  sendResponse(res, httpStatus.OK, 'Appointments fetched successfully', result.items, result.meta);
});

export const getAppointmentById = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentsService.getAppointmentById(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Appointment fetched successfully', result);
});

export const updateAppointment = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentsService.updateAppointment(req.params.id, req.body, req.user!);
  sendResponse(res, httpStatus.OK, 'Appointment updated successfully', result);
});

export const cancelAppointment = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentsService.cancelAppointment(
    req.params.id,
    req.body?.cancellationReason,
    req.user!
  );
  sendResponse(res, httpStatus.OK, 'Appointment cancelled successfully', result);
});

export const rescheduleAppointment = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentsService.rescheduleAppointment(
    req.params.id,
    req.body.scheduledStart,
    req.body.scheduledEnd,
    req.user!
  );
  sendResponse(res, httpStatus.OK, 'Appointment rescheduled successfully', result);
});

export const confirmAppointment = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentsService.confirmAppointment(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Appointment confirmed successfully', result);
});

export const completeAppointment = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentsService.completeAppointment(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Appointment completed successfully', result);
});

export const getMyAppointments = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentsService.getMyAppointments(req.user!);
  sendResponse(res, httpStatus.OK, 'My appointments fetched successfully', result);
});

