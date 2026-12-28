import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as servicesController from './services.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createServiceSchema, updateServiceSchema } from './services.validation';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validate(createServiceSchema),
  servicesController.createService
);
router.get('/', servicesController.listServices);
router.get('/:id', servicesController.getServiceById);
router.patch(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validate(updateServiceSchema),
  servicesController.updateService
);
router.delete(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  servicesController.deleteService
);

export const serviceRoutes = router;

