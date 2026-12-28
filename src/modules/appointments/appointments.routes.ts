import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as appointmentsController from './appointments.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  createAppointmentSchema,
  updateAppointmentSchema,
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
} from './appointments.validation';

const router = Router();

router.use(authenticate);

router.get('/my-appointments', appointmentsController.getMyAppointments);
router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.PATIENT),
  validate(createAppointmentSchema),
  appointmentsController.createAppointment
);
router.get('/', appointmentsController.listAppointments);
router.get('/:id', appointmentsController.getAppointmentById);
router.patch(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST),
  validate(updateAppointmentSchema),
  appointmentsController.updateAppointment
);
router.patch(
  '/:id/cancel',
  validate(cancelAppointmentSchema),
  appointmentsController.cancelAppointment
);
router.patch(
  '/:id/reschedule',
  validate(rescheduleAppointmentSchema),
  appointmentsController.rescheduleAppointment
);
router.patch(
  '/:id/confirm',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.RECEPTIONIST),
  appointmentsController.confirmAppointment
);
router.patch(
  '/:id/complete',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR),
  appointmentsController.completeAppointment
);

export const appointmentRoutes = router;

