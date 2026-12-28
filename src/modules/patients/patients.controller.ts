import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as patientsService from './patients.service';

export const createPatient = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientsService.createPatient(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Patient created successfully', result);
});

export const listPatients = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientsService.listPatients(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Patients fetched successfully', result.items, result.meta);
});

export const getPatientById = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientsService.getPatientById(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Patient fetched successfully', result);
});

export const updatePatient = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientsService.updatePatient(req.params.id, req.body, req.user!);
  sendResponse(res, httpStatus.OK, 'Patient updated successfully', result);
});

export const deletePatient = asyncHandler(async (req: Request, res: Response) => {
  await patientsService.deletePatient(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Patient deleted successfully');
});

export const getPatientAppointments = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientsService.getPatientAppointments(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Patient appointments fetched successfully', result);
});

export const getPatientReports = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientsService.getPatientReports(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Patient reports fetched successfully', result);
});

export const getPatientPayments = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientsService.getPatientPayments(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Patient payments fetched successfully', result);
});

