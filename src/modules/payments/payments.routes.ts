import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as paymentsController from './payments.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createPaymentSchema } from './payments.validation';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT),
  validate(createPaymentSchema),
  paymentsController.processPayment
);
router.get(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ACCOUNTANT),
  paymentsController.listPayments
);
router.get('/invoice/:invoiceId', paymentsController.getPaymentsByInvoice);
router.get('/:id', paymentsController.getPaymentById);

export const paymentRoutes = router;

