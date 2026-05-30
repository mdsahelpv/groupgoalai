import { io, Socket } from "socket.io-client";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  return socket;
}

export function connectSocket(token: string): Socket {
  if (socket?.connected) return socket;

  socket = io(WS_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });

  socket.on("connect", () => console.debug("WebSocket connected"));
  socket.on("disconnect", (reason) => console.debug("WebSocket disconnected:", reason));
  socket.on("connect_error", (err) => console.debug("WebSocket error:", err.message));

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function joinGroup(groupId: string) {
  socket?.emit("join:group", { groupId });
}

export function leaveGroup(groupId: string) {
  socket?.emit("leave:group", { groupId });
}
