import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as billingController from './billing.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createInvoiceSchema, applyDiscountSchema } from './billing.validation';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT),
  validate(createInvoiceSchema),
  billingController.createInvoice
);
router.get('/', billingController.listInvoices);
router.get('/:id', billingController.getInvoiceById);
router.patch(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ACCOUNTANT),
  billingController.updateInvoice
);
router.post(
  '/:id/discount',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ACCOUNTANT),
  validate(applyDiscountSchema),
  billingController.applyDiscount
);
router.get('/:id/receipt', billingController.getReceipt);

export const billingRoutes = router;

