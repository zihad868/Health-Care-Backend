import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as queueController from './queue.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { checkInSchema } from './queue.validation';

const router = Router();

router.use(authenticate);

router.get('/my-status', authorize(UserRole.PATIENT), queueController.getMyQueueStatus);
router.get('/doctor/:doctorId', queueController.getDoctorQueue);
router.post(
  '/check-in',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.RECEPTIONIST),
  validate(checkInSchema),
  queueController.checkIn
);
router.get('/', queueController.listQueue);
router.get('/:id', queueController.getQueueById);
router.patch(
  '/:id/call',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST),
  queueController.callToken
);
router.patch(
  '/:id/complete',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR),
  queueController.completeToken
);
router.patch(
  '/:id/skip',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST),
  queueController.skipToken
);
router.patch(
  '/:id/recall',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST),
  queueController.recallToken
);

export const queueRoutes = router;

