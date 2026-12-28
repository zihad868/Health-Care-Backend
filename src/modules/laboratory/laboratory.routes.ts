import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as labController from './laboratory.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  createSampleSchema,
  updateSampleStatusSchema,
  createResultSchema,
  updateResultSchema,
} from './laboratory.validation';

const router = Router();

router.use(authenticate);

router.post(
  '/orders',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.DOCTOR),
  validate(createOrderSchema),
  labController.createOrder
);
router.get('/orders', labController.listOrders);
router.get('/orders/:id', labController.getOrderById);
router.patch(
  '/orders/:id/status',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR, UserRole.LAB_TECHNICIAN),
  validate(updateOrderStatusSchema),
  labController.updateOrderStatus
);

router.post(
  '/samples',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN),
  validate(createSampleSchema),
  labController.createSample
);
router.get('/samples', labController.listSamples);
router.patch(
  '/samples/:id/status',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN),
  validate(updateSampleStatusSchema),
  labController.updateSampleStatus
);

router.post(
  '/results',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN),
  validate(createResultSchema),
  labController.createResult
);
router.get('/results/:id', labController.getResultById);
router.patch(
  '/results/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.DOCTOR),
  validate(updateResultSchema),
  labController.updateResult
);

export const laboratoryRoutes = router;

