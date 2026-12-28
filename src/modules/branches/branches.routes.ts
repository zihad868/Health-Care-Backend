import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as branchesController from './branches.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createBranchSchema, updateBranchSchema } from './branches.validation';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN),
  validate(createBranchSchema),
  branchesController.createBranch
);
router.get('/', branchesController.listBranches);
router.get('/:id', branchesController.getBranchById);
router.patch(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validate(updateBranchSchema),
  branchesController.updateBranch
);
router.delete(
  '/:id',
  authorize(UserRole.SUPER_ADMIN),
  branchesController.deleteBranch
);
router.get(
  '/:id/stats',
  authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  branchesController.getBranchStats
);

export const branchRoutes = router;

