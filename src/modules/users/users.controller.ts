import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as usersService from './users.service';

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const result = await usersService.createUser(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'User created successfully', result);
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const result = await usersService.listUsers(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Users fetched successfully', result.items, result.meta);
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const result = await usersService.updateUser(req.params.id, req.body, req.user!);
  sendResponse(res, httpStatus.OK, 'User updated successfully', result);
});

