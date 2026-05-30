import { Socket } from "socket.io";
import { logger } from "../utils/logger";
import { prisma } from "../config/database";
import { emitToGroup, emitToUser } from "./index";

interface NudgeReadPayload {
  nudgeId: string;
}

interface TypingPayload {
  groupId: string;
  isTyping: boolean;
}

interface GroupJoinPayload {
  groupId: string;
}

interface MessagePayload {
  groupId: string;
  text: string;
}

export function registerHandlers(socket: Socket) {
  const userId = (socket as any).userId as string;

  socket.on("nudge:read", async (data: NudgeReadPayload) => {
    try {
      await prisma.nudge.update({
        where: { id: data.nudgeId },
        data: { status: "read", readAt: new Date() },
      });
      logger.debug({ nudgeId: data.nudgeId, userId }, "Nudge marked as read");
    } catch (err) {
      logger.error({ err, nudgeId: data.nudgeId }, "Failed to mark nudge as read");
    }
  });

  socket.on("typing", (data: TypingPayload) => {
    socket.to(`group:${data.groupId}`).emit("typing", {
      userId,
      isTyping: data.isTyping,
    });
  });

  socket.on("join:group", (data: GroupJoinPayload) => {
    socket.join(`group:${data.groupId}`);
    logger.debug({ userId, groupId: data.groupId }, "User joined group room");
  });

  socket.on("leave:group", (data: GroupJoinPayload) => {
    socket.leave(`group:${data.groupId}`);
    logger.debug({ userId, groupId: data.groupId }, "User left group room");
  });

  socket.on("message", async (data: MessagePayload) => {
    try {
      const group = await prisma.group.findUnique({
        where: { id: data.groupId },
        select: { id: true, displayName: true },
      });

      if (!group) return;

      const message = {
        userId,
        groupId: data.groupId,
        text: data.text,
        timestamp: new Date().toISOString(),
      };

      emitToGroup(data.groupId, "message:new", message);
    } catch (err) {
      logger.error({ err, groupId: data.groupId }, "Failed to handle chat message");
    }
  });

  socket.on("disconnect", () => {
    logger.info({ userId, socketId: socket.id }, "User disconnected");
  });
}
