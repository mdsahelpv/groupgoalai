import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      JWT_SECRET: "test-secret-key-that-is-at-least-32-chars-long!!",
      JWT_REFRESH_SECRET: "test-refresh-secret-key-at-least-32-chars-long!",
      REDIS_URL: "redis://localhost:6379",
    },
    server: {
      deps: {
        fallbackCJS: true,
      },
    },
  },
});
