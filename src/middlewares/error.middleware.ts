import { Request, Response, NextFunction } from 'express';
import httpStatus from 'http-status';
import { Prisma } from '@prisma/client';
import { ApiError, FieldError } from '../utils/ApiError';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): Response => {
  let statusCode: number = httpStatus.INTERNAL_SERVER_ERROR;
  let message = 'Internal server error';
  let errors: FieldError[] = [];

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      statusCode = httpStatus.CONFLICT;
      const target = (err.meta?.target as string[])?.join(', ') || 'field';
      message = `Duplicate value for ${target}`;
      errors = [{ field: target, message }];
    } else if (err.code === 'P2025') {
      statusCode = httpStatus.NOT_FOUND;
      message = 'Record not found';
    } else if (err.code === 'P2003') {
      statusCode = httpStatus.BAD_REQUEST;
      message = 'Invalid foreign key reference';
    } else {
      statusCode = httpStatus.BAD_REQUEST;
      message = 'Database request error';
    }
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = httpStatus.BAD_REQUEST;
    message = 'Invalid database query parameters';
  } else if (err instanceof Error) {
    message = env.NODE_ENV === 'production' ? 'Internal server error' : err.message;
  }

  logger.error(
    {
      err: env.NODE_ENV === 'production' ? undefined : err,
      statusCode,
      path: req.originalUrl,
      method: req.method,
      correlationId: req.correlationId,
    },
    message
  );

  return res.status(statusCode).json({
    success: false,
    message,
    errors,
    ...(env.NODE_ENV === 'development' && err instanceof Error ? { stack: err.stack } : {}),
  });
};

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(new ApiError(httpStatus.NOT_FOUND, `Route ${req.originalUrl} not found`));
};

