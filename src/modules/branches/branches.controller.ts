import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as branchesService from './branches.service';

export const createBranch = asyncHandler(async (req: Request, res: Response) => {
  const result = await branchesService.createBranch(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Branch created successfully', result);
});

export const listBranches = asyncHandler(async (req: Request, res: Response) => {
  const result = await branchesService.listBranches(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Branches fetched successfully', result.items, result.meta);
});

export const getBranchById = asyncHandler(async (req: Request, res: Response) => {
  const result = await branchesService.getBranchById(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Branch fetched successfully', result);
});

export const updateBranch = asyncHandler(async (req: Request, res: Response) => {
  const result = await branchesService.updateBranch(req.params.id, req.body, req.user!);
  sendResponse(res, httpStatus.OK, 'Branch updated successfully', result);
});

export const deleteBranch = asyncHandler(async (req: Request, res: Response) => {
  await branchesService.deleteBranch(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Branch deleted successfully');
});

export const getBranchStats = asyncHandler(async (req: Request, res: Response) => {
  const result = await branchesService.getBranchStats(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Branch statistics fetched successfully', result);
});

