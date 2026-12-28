import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as paymentsController from './payments.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createRefundSchema } from './payments.validation';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ACCOUNTANT),
  validate(createRefundSchema),
  paymentsController.createRefund
);
router.get(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ACCOUNTANT),
  paymentsController.listRefunds
);
router.get(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ACCOUNTANT),
  paymentsController.getRefundById
);
router.patch(
  '/:id/approve',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ACCOUNTANT),
  paymentsController.approveRefund
);

export const refundRoutes = router;

