"use client";

import { useEffect } from "react";
import { connectSocket, disconnectSocket } from "@/lib/websocket";
import { useQueryClient } from "@tanstack/react-query";

export function useSocket() {
  const qc = useQueryClient();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const socket = connectSocket(token);

    socket.on("nudge:new", () => {
      qc.invalidateQueries({ queryKey: ["nudges"] });
    });

    socket.on("goal:updated", () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
    });

    socket.on("task:completed", () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
    });

    return () => { disconnectSocket(); };
  }, [qc]);
}
