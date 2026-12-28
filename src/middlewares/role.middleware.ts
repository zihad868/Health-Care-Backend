import { Request, Response, NextFunction } from 'express';
import httpStatus from 'http-status';
import { UserRole } from '@prisma/client';
import { ApiError } from '../utils/ApiError';

export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new ApiError(httpStatus.UNAUTHORIZED, 'Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(httpStatus.FORBIDDEN, 'You do not have permission to perform this action')
      );
    }

    next();
  };
};

