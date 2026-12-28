import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as servicesService from './services.service';

export const createService = asyncHandler(async (req: Request, res: Response) => {
  const result = await servicesService.createService(req.body);
  sendResponse(res, httpStatus.CREATED, 'Service created successfully', result);
});

export const listServices = asyncHandler(async (req: Request, res: Response) => {
  const result = await servicesService.listServices(req.query as Record<string, unknown>);
  sendResponse(res, httpStatus.OK, 'Services fetched successfully', result.items, result.meta);
});

export const getServiceById = asyncHandler(async (req: Request, res: Response) => {
  const result = await servicesService.getServiceById(req.params.id);
  sendResponse(res, httpStatus.OK, 'Service fetched successfully', result);
});

export const updateService = asyncHandler(async (req: Request, res: Response) => {
  const result = await servicesService.updateService(req.params.id, req.body);
  sendResponse(res, httpStatus.OK, 'Service updated successfully', result);
});

export const deleteService = asyncHandler(async (req: Request, res: Response) => {
  await servicesService.deleteService(req.params.id);
  sendResponse(res, httpStatus.OK, 'Service deleted successfully');
});

