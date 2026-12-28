import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as auditController from './audit.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { authorize } from '../../middlewares/role.middleware';

const router = Router();

router.use(authenticate, authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN));

router.get('/', auditController.listAuditLogs);
router.get('/:id', auditController.getAuditLogById);

export const auditRoutes = router;

