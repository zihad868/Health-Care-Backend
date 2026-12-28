import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import * as billingService from './billing.service';

export const createInvoice = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.createInvoice(req.body, req.user!);
  sendResponse(res, httpStatus.CREATED, 'Invoice created successfully', result);
});

export const listInvoices = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.listInvoices(req.query as Record<string, unknown>, req.user!);
  sendResponse(res, httpStatus.OK, 'Invoices fetched successfully', result.items, result.meta);
});

export const getInvoiceById = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.getInvoiceById(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Invoice fetched successfully', result);
});

export const updateInvoice = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.updateInvoice(req.params.id, req.body, req.user!);
  sendResponse(res, httpStatus.OK, 'Invoice updated successfully', result);
});

export const applyDiscount = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.applyDiscount(
    req.params.id,
    req.body.discountAmount,
    req.body.discountReason,
    req.user!
  );
  sendResponse(res, httpStatus.OK, 'Discount applied successfully', result);
});

export const getReceipt = asyncHandler(async (req: Request, res: Response) => {
  const invoice = await billingService.getInvoiceById(req.params.id, req.user!);
  sendResponse(res, httpStatus.OK, 'Invoice receipt fetched successfully', {
    invoiceNumber: invoice.invoiceNumber,
    patient: invoice.patient,
    branch: invoice.branch,
    items: invoice.items,
    subtotal: invoice.subtotal,
    discountAmount: invoice.discountAmount,
    totalAmount: invoice.totalAmount,
    paidAmount: invoice.paidAmount,
    dueAmount: invoice.dueAmount,
    status: invoice.status,
    payments: invoice.payments,
  });
});

