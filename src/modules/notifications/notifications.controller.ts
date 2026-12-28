import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as notificationsService from './notifications.service';

export const listNotifications = asyncHandler(async (req: Request, res: Response) => {
  const result = await notificationsService.listNotifications(
    req.user!.id,
    req.query as Record<string, unknown>
  );
  sendResponse(res, httpStatus.OK, 'Notifications fetched successfully', result.items, result.meta);
});

export const getUnreadCount = asyncHandler(async (req: Request, res: Response) => {
  const result = await notificationsService.getUnreadCount(req.user!.id);
  sendResponse(res, httpStatus.OK, 'Unread count fetched successfully', result);
});

export const markAsRead = asyncHandler(async (req: Request, res: Response) => {
  const result = await notificationsService.markAsRead(req.params.id, req.user!.id);
  sendResponse(res, httpStatus.OK, 'Notification marked as read', result);
});

export const markAllAsRead = asyncHandler(async (req: Request, res: Response) => {
  await notificationsService.markAllAsRead(req.user!.id);
  sendResponse(res, httpStatus.OK, 'All notifications marked as read');
});

export const deleteNotification = asyncHandler(async (req: Request, res: Response) => {
  await notificationsService.deleteNotification(req.params.id, req.user!.id);
  sendResponse(res, httpStatus.OK, 'Notification deleted');
});

