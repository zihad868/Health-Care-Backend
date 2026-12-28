import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as doctorsController from './doctors.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createDoctorSchema, updateDoctorSchema } from './doctors.validation';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validate(createDoctorSchema),
  doctorsController.createDoctor
);
router.get('/', doctorsController.listDoctors);
router.get('/:id', doctorsController.getDoctorById);
router.patch(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validate(updateDoctorSchema),
  doctorsController.updateDoctor
);
router.delete(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  doctorsController.deleteDoctor
);
router.get('/:id/schedules', doctorsController.getDoctorSchedules);
router.get('/:id/appointments', doctorsController.getDoctorAppointments);
router.get('/:id/availability', doctorsController.getDoctorAvailability);

export const doctorRoutes = router;

