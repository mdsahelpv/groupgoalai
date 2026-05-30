import { PrismaClient } from "@prisma/client";
import { env } from "./env";

export const prisma = new PrismaClient({
  log: env.NODE_ENV === "development"
    ? ["query", "warn", "error"]
    : ["warn", "error"],
  datasources: {
    db: {
      url: env.DATABASE_URL + (
        env.DATABASE_URL?.includes("?") ? "&" : "?"
      ) + [
        "connection_limit=25",
        "pool_timeout=10",
        "statement_cache_size=100",
        "idle_in_transaction_session_timeout=30000",
      ].join("&"),
    },
  },
});

process.on("beforeExit", async () => {
  await prisma.$disconnect();
});
