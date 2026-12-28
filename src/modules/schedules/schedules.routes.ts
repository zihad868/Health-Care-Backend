import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as schedulesController from './schedules.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createScheduleSchema, updateScheduleSchema } from './schedules.validation';

const router = Router();

router.use(authenticate);

router.get('/availability', schedulesController.checkAvailability);
router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR),
  validate(createScheduleSchema),
  schedulesController.createSchedule
);
router.get('/', schedulesController.listSchedules);
router.get('/:id', schedulesController.getScheduleById);
router.patch(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR),
  validate(updateScheduleSchema),
  schedulesController.updateSchedule
);
router.delete(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR),
  schedulesController.deleteSchedule
);

export const scheduleRoutes = router;

