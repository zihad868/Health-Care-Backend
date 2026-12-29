import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import httpStatus from 'http-status';

import { env } from './config/env';
import { logger } from './utils/logger';
import { swaggerSpec } from './config/swagger';
import { globalRateLimiter } from './middlewares/rateLimit.middleware';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';

import { authRoutes } from './modules/auth/auth.routes';
import { userRoutes } from './modules/users/users.routes';
import { branchRoutes } from './modules/branches/branches.routes';
import { patientRoutes } from './modules/patients/patients.routes';
import { doctorRoutes } from './modules/doctors/doctors.routes';
import { scheduleRoutes } from './modules/schedules/schedules.routes';
import { appointmentRoutes } from './modules/appointments/appointments.routes';
import { queueRoutes } from './modules/queue/queue.routes';
import { serviceRoutes } from './modules/services/services.routes';
import { laboratoryRoutes } from './modules/laboratory/laboratory.routes';
import { reportRoutes } from './modules/reports/reports.routes';
import { billingRoutes } from './modules/billing/billing.routes';
import { paymentRoutes } from './modules/payments/payments.routes';
import { refundRoutes } from './modules/payments/refunds.routes';
import { notificationRoutes } from './modules/notifications/notifications.routes';
import { auditRoutes } from './modules/audit/audit.routes';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes';

const app = express();

// Security & Parsing Middlewares
app.use(helmet());
const allowedOrigins = env.FRONTEND_URL.split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, '');
      if (allowedOrigins.includes(normalized) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(globalRateLimiter);

// Correlation ID & Request Logging
app.use((req, _res, next) => {
  req.correlationId = (req.headers['x-correlation-id'] as string) || crypto.randomUUID();
  next();
});
app.use(pinoHttp({ logger }));

// Swagger Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health Check
app.get('/api/v1/health', (_req: Request, res: Response) => {
  res.status(httpStatus.OK).json({
    success: true,
    message: 'Healthcare Management API is healthy',
    data: {
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
    },
    meta: null,
  });
});

// API v1 Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/branches', branchRoutes);
app.use('/api/v1/patients', patientRoutes);
app.use('/api/v1/doctors', doctorRoutes);
app.use('/api/v1/schedules', scheduleRoutes);
app.use('/api/v1/appointments', appointmentRoutes);
app.use('/api/v1/queue', queueRoutes);
app.use('/api/v1/services', serviceRoutes);
app.use('/api/v1/laboratory', laboratoryRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/invoices', billingRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/refunds', refundRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/audit-logs', auditRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);

// 404 & Global Error Handler
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
