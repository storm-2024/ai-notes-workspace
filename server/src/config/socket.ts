import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import type { AuthPayload } from '../middlewares/authMiddleware.ts';

let io: Server;

export const initSocket = (httpServer: HttpServer): Server => {
  io = new Server(httpServer, {
 cors: {
      origin: (origin, callback) => {
        const mainClient = process.env.CLIENT_URL || 'http://localhost:5173';
        const isProjectPreview =
          typeof origin === 'string' &&
          origin.startsWith('https://ai-notes-workspace-') &&
          origin.endsWith('.vercel.app');

        if (!origin || origin === mainClient || isProjectPreview) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    },
  });

  // وسيط مصادقة WebSockets قبل السماح بالاتصال
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const secret = process.env.JWT_SECRET;

      if (!token || !secret) {
        return next(new Error('Authentication error: Token missing'));
      }

      const decoded = jwt.verify(token, secret) as AuthPayload;
      socket.data.user = decoded;
      next();
    } catch {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const workspaceId = socket.data.user?.workspaceId;
    if (workspaceId) {
      // عزل كل موظف في غرفة خاصة بمكتبه فقط
      socket.join(workspaceId);
      console.log(`Client ${socket.id} joined workspace room: ${workspaceId}`);
    }

    socket.on('disconnect', () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error('Socket.io has not been initialized!');
  }
  return io;
};
