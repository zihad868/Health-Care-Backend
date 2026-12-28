import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as dashboardController from './dashboard.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';

const router = Router();

router.use(
  authenticate,
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ACCOUNTANT)
);

router.get('/overview', dashboardController.getOverview);
router.get('/patients', dashboardController.getPatients);
router.get('/appointments', dashboardController.getAppointments);
router.get('/doctors', dashboardController.getDoctors);
router.get('/laboratory', dashboardController.getLaboratory);
router.get('/revenue', dashboardController.getRevenue);
router.get('/branch-performance', dashboardController.getBranchPerformance);

export const dashboardRoutes = router;

