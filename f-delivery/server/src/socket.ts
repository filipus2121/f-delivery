import { Server } from 'socket.io';
import type { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from './auth';
import { prisma } from './db';

let io: Server | null = null;

export function initIo(httpServer: HttpServer) {
  io = new Server(httpServer, { cors: { origin: '*', credentials: false } });
  io.use(async (socket, next) => {
    try {
      const token = (socket.handshake.auth as { token?: string })?.token;
      if (!token) return next(new Error('unauthorized'));
      const payload = jwt.verify(token, JWT_SECRET) as { id: string };
      const user = await prisma.user.findUnique({ where: { id: payload.id } });
      if (!user || user.blocked) return next(new Error('unauthorized'));
      (socket.data as { userId: string }).userId = user.id;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });
  io.on('connection', (socket) => {
    const userId = (socket.data as { userId: string }).userId;
    socket.join(`user:${userId}`);
  });
  return io;
}

export function emitUser(userId: string, event: string, payload: unknown) {
  io?.to(`user:${userId}`).emit(event, payload);
}

export function emitAll(event: string, payload: unknown) {
  io?.emit(event, payload);
}
