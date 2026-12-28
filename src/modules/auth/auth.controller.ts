import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as authService from './auth.service';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.registerPatient(req.body);
  sendResponse(res, httpStatus.CREATED, 'Patient registered successfully', result);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const result = await authService.login(email, password);
  sendResponse(res, httpStatus.OK, 'Login successful', result);
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await authService.logout(req.body?.refreshToken, req.user?.id);
  sendResponse(res, httpStatus.OK, 'Logged out successfully');
});

export const refreshToken = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.refreshAccessToken(req.body.refreshToken);
  sendResponse(res, httpStatus.OK, 'Token refreshed successfully', result);
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.forgotPassword(req.body.email);
  sendResponse(res, httpStatus.OK, result.message, result);
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.resetPassword(req.body.token, req.body.newPassword);
  sendResponse(res, httpStatus.OK, 'Password reset successfully');
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.getMe(req.user!.id);
  sendResponse(res, httpStatus.OK, 'Profile fetched successfully', result);
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.changePassword(
    req.user!.id,
    req.body.currentPassword,
    req.body.newPassword
  );
  sendResponse(res, httpStatus.OK, 'Password changed successfully');
});

