import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../src/app";
import { prisma } from "../../../src/config/database";
import jwt from "jsonwebtoken";
import { env } from "../../../src/config/env";

vi.mock("../../../src/config/database", () => ({
  prisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
    group: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
    goal: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), count: vi.fn(), update: vi.fn() },
    task: { findMany: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn(), count: vi.fn(), findFirst: vi.fn() },
    nudge: { findMany: vi.fn(), create: vi.fn(), aggregate: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
    groupMember: { findMany: vi.fn(), create: vi.fn() },
    stateDefinition: { findUnique: vi.fn() },
    stateMachineInstance: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    toneProfile: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    integrationLog: { create: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    conversationMemory: { findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]),
    $disconnect: vi.fn(),
  },
}));

vi.mock("../../../src/config/redis", () => ({
  redis: {
    ping: vi.fn().mockResolvedValue("PONG"),
    on: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    quit: vi.fn(),
    get: vi.fn().mockResolvedValue(null),
    setex: vi.fn().mockResolvedValue("OK"),
  },
  connectRedis: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../../src/config/env", () => ({
  env: {
    JWT_SECRET: "test-jwt-secret-thats-at-least-32-chars-long!!",
    JWT_REFRESH_SECRET: "test-refresh-secret-thats-also-32-chars!",
    JWT_ACCESS_EXPIRY: "15m",
    JWT_REFRESH_EXPIRY: "30d",
    NODE_ENV: "test",
    CORS_ORIGIN: "http://localhost:3000",
    PORT: 3001,
    REDIS_URL: "redis://localhost:6379",
    DATABASE_URL: "postgresql://test:test@localhost:5432/test",
    ENABLE_TONE_LEARNING: false,
    ENABLE_NUDGE_SCHEDULER: false,
    ENABLE_VOICE_NOTES: false,
    TWILIO_ACCOUNT_SID: undefined,
    TWILIO_AUTH_TOKEN: undefined,
    TWILIO_VERIFY_SERVICE_SID: undefined,
    OPENAI_API_KEY: undefined,
    PINECONE_API_KEY: undefined,
    PINECONE_INDEX_NAME: "test",
    AMADEUS_API_KEY: undefined,
    AMADEUS_API_SECRET: undefined,
    YELP_API_KEY: undefined,
  },
}));

const mockUser = { id: "user-1", phone: "+15550000001", displayName: "Test User", email: null, role: "member", deletedAt: null, avatarUrl: null, timezone: "UTC", toneProfileId: null, preferences: {}, plan: "free", createdAt: new Date(), groupMemberships: [] };

function getAuthToken(overrides = {}): string {
  const payload = { sub: mockUser.id, phone: mockUser.phone, role: mockUser.role, ...overrides };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "15m" } as any);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Auth Routes", () => {
  const app = createApp();

  it("POST /api/v1/auth/otp/send - missing phone returns 400", async () => {
    const res = await request(app).post("/api/v1/auth/otp/send").send({});
    expect(res.status).toBe(400);
  });

  it("GET /health - returns ok", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
  });

  it("GET /api/v1/users/me - without auth returns 401", async () => {
    const res = await request(app).get("/api/v1/users/me");
    expect(res.status).toBe(401);
  });

  it("GET /api/v1/users/me - with valid token calls service", async () => {
    (prisma.user.findUnique as any).mockResolvedValue(mockUser);

    const res = await request(app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
  });
});

describe("Goals Routes", () => {
  const app = createApp();

  it("GET /api/v1/goals - returns goals list", async () => {
    (prisma.goal.findMany as any).mockResolvedValue([
      { id: "g-1", title: "Test Goal", status: "active", progress: 0.5, groupId: "grp-1", group: { displayName: "Group" }, tasks: [], createdBy: "user-1" },
    ]);
    (prisma.goal.count as any).mockResolvedValue(1);

    const res = await request(app)
      .get("/api/v1/goals")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
  });

  it("POST /api/v1/goals - creates goal", async () => {
    const uuid = "00000000-0000-4000-8000-000000000001";
    (prisma.group.findUnique as any).mockResolvedValue({ id: uuid, displayName: "Test Group" });
    (prisma.goal.create as any).mockResolvedValue({ id: "g-1", title: "New Goal", status: "active" });
    (prisma.group.update as any).mockResolvedValue({});
    (prisma.task.findMany as any).mockResolvedValue([]);

    const res = await request(app)
      .post("/api/v1/goals")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "test-idem-goal-001")
      .send({ group_id: uuid, title: "New Goal", decompose: false });
    expect(res.status).toBe(201);
  });
});

describe("Groups Routes", () => {
  const app = createApp();

  it("GET /api/v1/groups - returns groups", async () => {
    (prisma.group.findMany as any).mockResolvedValue([
      {
        id: "grp-1", displayName: "Test Group", platform: "whatsapp", platformGroupId: "jid_1",
        language: "en", goalCount: 2, memberCount: 5, lastActiveAt: new Date(),
        members: [{ role: "owner" }],
        _count: { goals: 2, members: 5 },
      },
    ]);

    const res = await request(app)
      .get("/api/v1/groups")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
  });

  it("POST /api/v1/groups - creates group", async () => {
    (prisma.group.create as any).mockResolvedValue({
      id: "grp-1", displayName: "New Group", platform: "whatsapp", platformGroupId: "jid_123", language: "en",
    });

    const res = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "test-idem-group-001")
      .send({ display_name: "New Group", platform: "whatsapp", platform_group_id: "jid_123" });
    expect(res.status).toBe(201);
  });
});

describe("Tasks Routes", () => {
  const app = createApp();

  it("PATCH /api/v1/tasks/:id - updates task status", async () => {
    (prisma.task.update as any).mockResolvedValue({ id: "t-1", status: "done", completedAt: new Date(), goalId: "g-1" });
    (prisma.task.findMany as any).mockResolvedValue([{ status: "done" }, { status: "done" }]);
    (prisma.goal.update as any).mockResolvedValue({});

    const res = await request(app)
      .patch("/api/v1/tasks/t-1")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .send({ status: "done" });
    expect(res.status).toBe(200);
  });
});

describe("Nudges Routes", () => {
  const app = createApp();

  it("GET /api/v1/nudges - returns nudge list", async () => {
    (prisma.nudge.findMany as any).mockResolvedValue([
      { id: "n-1", nudgeType: "check_in", status: "sent", content: "Hello", goal: { title: "Goal" }, sentAt: new Date() },
    ]);

    const res = await request(app)
      .get("/api/v1/nudges")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
  });
});

describe("Integration Routes", () => {
  const app = createApp();

  it("POST /api/v1/integrations/:provider/search - returns results", async () => {
    const res = await request(app)
      .post("/api/v1/integrations/google_flights/search")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "test-idem-int-001")
      .send({ origin: "JFK", destination: "LAX" });
    expect(res.status).toBe(200);
  });
});

describe("Analytics Routes", () => {
  const app = createApp();

  it("GET /api/v1/analytics/goals - returns analytics", async () => {
    (prisma.goal.count as any).mockResolvedValue(10);
    (prisma.nudge.aggregate as any).mockResolvedValue({ _avg: { effectiveness: 0.7 } });
    (prisma.task.findMany as any).mockResolvedValue([]);
    (prisma.goal.findMany as any).mockResolvedValue([]);

    const res = await request(app)
      .get("/api/v1/analytics/goals")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
  });
});


