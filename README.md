# Healthcare & Diagnostic Center Management System — Backend

A production-quality, modular Node.js + TypeScript + Express + PostgreSQL + Prisma + Socket.IO backend for managing multi-branch healthcare clinics and diagnostic centers.

## Features
- **Authentication & RBAC**: JWT Access + Refresh Token rotation, bcrypt password hashing, 7 roles (`SUPER_ADMIN`, `ADMIN`, `RECEPTIONIST`, `DOCTOR`, `LAB_TECHNICIAN`, `ACCOUNTANT`, `PATIENT`).
- **Multi-Branch & Centralized Patient Identity**: Branch-level access control with unified patient records across branches.
- **Doctor Schedules & Concurrent Appointment Booking**: Weekly schedules, date-specific exceptions, `Asia/Dhaka` timezone handling, and PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) to prevent double-booking.
- **Real-Time Queue Management**: Concurrency-safe daily serial tokens and live Socket.IO updates.
- **Laboratory & Medical Reports**: Full workflow (`CREATED` -> `SAMPLE_COLLECTED` -> `PROCESSING` -> `RESULT_ENTERED` -> `REVIEW` -> `APPROVED` -> `DELIVERED`) with approval restrictions.
- **Billing, Payments & Refunds**: Decimal-precision monetary calculations, idempotent payments, and refundable-balance validation.
- **Notifications, Audit Logs & Analytics**: Real-time notifications, immutable audit trail, and role-scoped dashboard analytics.

## Tech Stack
- **Runtime**: Node.js, TypeScript
- **Framework**: Express.js
- **Database & ORM**: PostgreSQL, Prisma ORM
- **Real-time**: Socket.IO
- **Validation**: Zod
- **Logging & Security**: Pino, Helmet, CORS, express-rate-limit
- **API Docs**: Swagger / OpenAPI (`/api-docs`)

## Setup & Installation
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment:
   ```bash
   cp .env.example .env
   ```
3. Run database migrations & generate Prisma client:
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   ```
4. Seed demo data:
   ```bash
   npm run prisma:seed
   ```
5. Start development server:
   ```bash
   npm run dev
   ```

## API Documentation
Swagger UI is available at: `http://localhost:5000/api-docs`

## Demo Credentials (Password: `Password123!`)
- **Super Admin**: `superadmin@healthcare.com`
- **Admin**: `admin@healthcare.com`
- **Receptionist**: `receptionist1@healthcare.com`
- **Doctor**: `doctor1@healthcare.com`
- **Lab Technician**: `labtech1@healthcare.com`
- **Accountant**: `accountant1@healthcare.com`
- **Patient**: `patient1@healthcare.com`
