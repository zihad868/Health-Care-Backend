import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as patientsController from './patients.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createPatientSchema, updatePatientSchema } from './patients.validation';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.RECEPTIONIST),
  validate(createPatientSchema),
  patientsController.createPatient
);
router.get(
  '/',
  authorize(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.RECEPTIONIST,
    UserRole.DOCTOR,
    UserRole.LAB_TECHNICIAN,
    UserRole.PATIENT
  ),
  patientsController.listPatients
);
router.get('/:id', patientsController.getPatientById);
router.patch(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.PATIENT),
  validate(updatePatientSchema),
  patientsController.updatePatient
);
router.delete(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  patientsController.deletePatient
);
router.get('/:id/appointments', patientsController.getPatientAppointments);
router.get('/:id/reports', patientsController.getPatientReports);
router.get('/:id/payments', patientsController.getPatientPayments);

export const patientRoutes = router;

