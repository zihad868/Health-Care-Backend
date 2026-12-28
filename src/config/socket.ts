import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './env';
import { logger } from '../utils/logger';
import { UserRole } from '@prisma/client';

let io: Server | null = null;

interface SocketUser {
  userId: string;
  email: string;
  role: UserRole;
  branchId: string | null;
}

export const initSocket = (httpServer: HttpServer): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: env.FRONTEND_URL,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use((socket: Socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }

      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as SocketUser;
      socket.data.user = decoded;
      next();
    } catch {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as SocketUser;
    logger.info({ userId: user.userId, role: user.role }, 'Socket connected');

    // Join personal user room for notifications
    socket.join(`user:${user.userId}`);

    if (user.branchId) {
      socket.join(`branch:${user.branchId}`);
    }

    socket.on('queue:subscribe', (payload: { doctorId?: string; branchId?: string; patientId?: string }) => {
      if (user.role === UserRole.PATIENT) {
        // Patients can only subscribe to their own queue updates
        if (payload.patientId) {
          socket.join(`patient:${payload.patientId}`);
        }
        return;
      }

      if (payload.doctorId && payload.branchId) {
        socket.join(`queue:${payload.branchId}:${payload.doctorId}`);
      } else if (payload.branchId) {
        socket.join(`branch:${payload.branchId}`);
      }
    });

    socket.on('disconnect', () => {
      logger.debug({ userId: user.userId }, 'Socket disconnected');
    });
  });

  return io;
};

export const getIO = (): Server | null => io;

export const emitToRoom = (room: string, event: string, data: unknown): void => {
  if (io) {
    io.to(room).emit(event, data);
  }
};

