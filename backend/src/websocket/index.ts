import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { env as envConfig } from "../config/env";

let io: Server | null = null;

const userSockets = new Map<string, Set<string>>();

interface JwtPayload {
  sub: string;
  phone: string;
}

export function initWebSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: envConfig.CORS_ORIGIN,
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const payload = jwt.verify(token as string, env.JWT_SECRET) as JwtPayload;
      (socket as any).userId = payload.sub;
      next();
    } catch {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const userId = (socket as any).userId;
    logger.info({ userId, socketId: socket.id }, "WebSocket connected");

    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId)!.add(socket.id);
    socket.join(`user:${userId}`);

    socket.on("typing", (data: { groupId: string; isTyping: boolean }) => {
      socket.to(`group:${data.groupId}`).emit("typing", { userId, isTyping: data.isTyping });
    });

    socket.on("join:group", (data: { groupId: string }) => {
      socket.join(`group:${data.groupId}`);
    });

    socket.on("leave:group", (data: { groupId: string }) => {
      socket.leave(`group:${data.groupId}`);
    });

    socket.on("disconnect", () => {
      logger.info({ userId, socketId: socket.id }, "WebSocket disconnected");
      const sockets = userSockets.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) userSockets.delete(userId);
      }
    });
  });

  logger.info("WebSocket server initialized");
  return io;
}

export function emitToUser(userId: string, event: string, data: any) {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, data);
}

export function emitToGroup(groupId: string, event: string, data: any) {
  if (!io) return;
  io.to(`group:${groupId}`).emit(event, data);
}

export function emitNudge(userId: string, nudge: any) {
  emitToUser(userId, "nudge:new", nudge);
}

export function emitGoalUpdate(userId: string, goalId: string, update: any) {
  emitToUser(userId, "goal:updated", { goalId, ...update });
}

export function emitTaskComplete(userId: string, task: any) {
  emitToUser(userId, "task:completed", task);
}

export function emitMilestone(userId: string, goalId: string, milestone: any) {
  emitToUser(userId, "milestone:reached", { goalId, ...milestone });
}

export function getIO() {
  return io;
}
