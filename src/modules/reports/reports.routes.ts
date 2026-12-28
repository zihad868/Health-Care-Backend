import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as reportsController from './reports.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createReportSchema } from './reports.validation';

const router = Router();

router.use(authenticate);

router.get('/my-reports', authorize(UserRole.PATIENT), reportsController.getMyReports);
router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.DOCTOR),
  validate(createReportSchema),
  reportsController.createReport
);
router.get('/', reportsController.listReports);
router.get('/:id', reportsController.getReportById);
router.post(
  '/:id/approve',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DOCTOR),
  reportsController.approveReport
);
router.post(
  '/:id/deliver',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.LAB_TECHNICIAN),
  reportsController.deliverReport
);
router.get('/:id/download', reportsController.downloadReport);

export const reportRoutes = router;

