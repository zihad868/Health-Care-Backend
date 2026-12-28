import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as paymentsService from './payments.service';

export const processPayment = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentsService.processPayment(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Payment processed successfully', result);
});

export const listPayments = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentsService.listPayments(req.query as Record<string, unknown>);
  sendResponse(res, httpStatus.OK, 'Payments fetched successfully', result.items, result.meta);
});

export const getPaymentById = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentsService.getPaymentById(req.params.id);
  sendResponse(res, httpStatus.OK, 'Payment fetched successfully', result);
});

export const getPaymentsByInvoice = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentsService.getPaymentsByInvoice(req.params.invoiceId);
  sendResponse(res, httpStatus.OK, 'Invoice payments fetched successfully', result);
});

export const createRefund = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentsService.createRefund(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Refund requested successfully', result);
});

export const listRefunds = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentsService.listRefunds(req.query as Record<string, unknown>);
  sendResponse(res, httpStatus.OK, 'Refunds fetched successfully', result.items, result.meta);
});

export const getRefundById = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentsService.getRefundById(req.params.id);
  sendResponse(res, httpStatus.OK, 'Refund fetched successfully', result);
});

export const approveRefund = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentsService.approveRefund(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Refund approved successfully', result);
});

