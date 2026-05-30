import { describe, it, expect, vi, beforeAll } from "vitest";
import request from "supertest";

vi.mock("../../../src/config/database", () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([{ 1: 1 }]),
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));

vi.mock("../../../src/config/redis", () => ({
  redis: {
    ping: vi.fn().mockResolvedValue("PONG"),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    on: vi.fn(),
  },
}));

import { createApp } from "../../../src/app";
import { prisma } from "../../../src/config/database";

const app = createApp();

describe("Auth API (Integration)", () => {
  beforeAll(() => {
    vi.clearAllMocks();
  });

  describe("POST /api/v1/auth/otp/send", () => {
    it("returns 400 for invalid phone", async () => {
      const res = await request(app)
        .post("/api/v1/auth/otp/send")
        .send({ phone: "invalid" });

      expect(res.status).toBe(400);
      expect(res.body.errors[0].code).toBe("VALIDATION_ERROR");
    });

    it("accepts valid phone (dev bypass)", async () => {
      const res = await request(app)
        .post("/api/v1/auth/otp/send")
        .send({ phone: "+15551234567" });

      expect(res.status).toBe(200);
      expect(res.body.data.ok).toBe(true);
    });
  });

  describe("POST /api/v1/auth/otp/verify", () => {
    it("returns 401 for wrong code", async () => {
      const res = await request(app)
        .post("/api/v1/auth/otp/verify")
        .send({ phone: "+15551234567", code: "000000" });

      expect(res.status).toBe(401);
    });

    it("accepts dev code and returns JWT for new user", async () => {
      (prisma.user.findUnique as any).mockResolvedValueOnce(null);
      (prisma.user.create as any).mockResolvedValueOnce({
        id: "new-user-id",
        phone: "+15559999999",
        displayName: null,
        plan: "free",
      });
      (prisma.user.update as any).mockResolvedValueOnce({ id: "new-user-id", lastActiveAt: new Date() });

      const res = await request(app)
        .post("/api/v1/auth/otp/verify")
        .send({ phone: "+15559999999", code: "123456" });

      expect(res.status).toBe(200);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.refresh_token).toBeTruthy();
      expect(res.body.data.user.is_new_user).toBe(true);
    });

    it("returns existing user as not new", async () => {
      (prisma.user.findUnique as any).mockResolvedValueOnce({
        id: "existing-user-id",
        phone: "+15551111111",
        displayName: "Existing",
        plan: "free",
      });
      (prisma.user.update as any).mockResolvedValueOnce({ id: "existing-user-id", lastActiveAt: new Date() });

      const res = await request(app)
        .post("/api/v1/auth/otp/verify")
        .send({ phone: "+15551111111", code: "123456" });

      expect(res.status).toBe(200);
      expect(res.body.data.user.is_new_user).toBe(false);
    });
  });

  describe("POST /api/v1/auth/refresh", () => {
    it("returns error for missing token", async () => {
      const res = await request(app)
        .post("/api/v1/auth/refresh")
        .send({});

      expect(res.status).toBe(400);
    });

    it("returns new tokens for valid refresh token", async () => {
      const { sign } = await import("jsonwebtoken");
      const refreshToken = sign(
        { sub: "user-id", phone: "+15551111111", plan: "free" },
        "test-refresh-secret-key-at-least-32-chars-long!",
        { expiresIn: "30d" }
      );

      const res = await request(app)
        .post("/api/v1/auth/refresh")
        .send({ refresh_token: refreshToken });

      expect(res.status).toBe(200);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.refresh_token).toBeTruthy();
    });

    it("returns 401 for invalid token", async () => {
      const res = await request(app)
        .post("/api/v1/auth/refresh")
        .send({ refresh_token: "not-a-valid-jwt" });

      expect(res.status).toBe(401);
    });
  });

  describe("GET /api/v1/users/me", () => {
    it("returns 401 without auth", async () => {
      const res = await request(app).get("/api/v1/users/me");
      expect(res.status).toBe(401);
    });
  });

  describe("GET /health", () => {
    it("returns health status", async () => {
      const res = await request(app).get("/health");
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBeDefined();
    });
  });
});
