import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../../../src/app";

// ─── Prisma mock ────────────────────────────────────────
vi.mock("../../../src/config/database", () => ({
  prisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
    group: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
    goal: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), count: vi.fn(), update: vi.fn(), delete: vi.fn() },
    task: { findMany: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn(), count: vi.fn(), findFirst: vi.fn(), delete: vi.fn(), deleteMany: vi.fn() },
    nudge: { findMany: vi.fn(), create: vi.fn(), aggregate: vi.fn(), updateMany: vi.fn(), count: vi.fn(), update: vi.fn() },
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

// ─── Redis mock ──────────────────────────────────────────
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
  bullRedis: {
    on: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    quit: vi.fn(),
  },
  connectRedis: vi.fn().mockResolvedValue(undefined),
}));

// ─── Env mock ────────────────────────────────────────────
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

// ─── LLM mock ────────────────────────────────────────────
vi.mock("../../../src/llm/router", () => ({
  llmRouter: vi.fn().mockResolvedValue({
    content: "Friendly reminder to complete your tasks!",
    tasks: [
      { title: "Research options", description: "Look into available choices", priority: "high", estimated_days: 2, depends_on: [], assignee_role: null, can_automate: false, integration_type: null },
      { title: "Make decision", description: "Choose the best option", priority: "medium", estimated_days: 1, depends_on: [0], assignee_role: null, can_automate: false, integration_type: null },
      { title: "Execute plan", description: "Put the decision into action", priority: "medium", estimated_days: 3, depends_on: [1], assignee_role: null, can_automate: false, integration_type: null },
    ],
    estimated_total_days: 6,
    parallel_possible: false,
  }),
}));

vi.mock("../../../src/llm/prompts", () => ({
  buildDecomposePrompt: vi.fn().mockReturnValue("mock decompose prompt"),
  buildNudgePrompt: vi.fn().mockReturnValue("mock nudge prompt"),
}));

// ─── Logger mock ─────────────────────────────────────────
vi.mock("../../../src/utils/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

// ─── WebSocket mock (no-op) ──────────────────────────────
vi.mock("../../../src/websocket", () => ({
  emitGoalUpdate: vi.fn(),
  emitTaskComplete: vi.fn(),
  emitMilestone: vi.fn(),
  emitNudge: vi.fn(),
  emitToUser: vi.fn(),
}));

// ─── Auth service mock (dev bypass) ─────────────────────
vi.mock("../../../src/services/auth.service", () => ({
  sendOtp: vi.fn().mockResolvedValue("dev_bypass"),
  verifyOtp: vi.fn().mockImplementation((phone: string, code: string) => {
    return Promise.resolve(code === "123456");
  }),
}));

import { prisma } from "../../../src/config/database";
import jwt from "jsonwebtoken";
import { env } from "../../../src/config/env";

// ─── Test constants ──────────────────────────────────────
const USER_ID = "user-flow-user-001";
const GROUP_ID = "00000000-0000-4000-8000-000000000010";
const GOAL_ID = "00000000-0000-4000-8000-000000000020";
const TASK_ID_1 = "00000000-0000-4000-8000-000000000031";
const TASK_ID_2 = "00000000-0000-4000-8000-000000000032";
const TASK_ID_3 = "00000000-0000-4000-8000-000000000033";
const NUDGE_ID = "00000000-0000-4000-8000-000000000040";

const mockUser = {
  id: USER_ID,
  phone: "+15550000001",
  displayName: "Test User",
  email: null,
  avatarUrl: null,
  timezone: "UTC",
  toneProfileId: null,
  preferences: { nudge_schedule: "default", max_daily_nudges: 3, notification_channels: ["push"] },
  plan: "free",
  consentOptIn: true,
  deletedAt: null,
  createdAt: new Date("2026-01-01"),
  lastActiveAt: new Date(),
  groupMemberships: [{ group: { id: GROUP_ID, displayName: "Test Group", platform: "whatsapp" } }],
  toneProfile: null,
};

function getAuthToken(overrides = {}): string {
  const payload = { sub: USER_ID, phone: mockUser.phone, role: "member", plan: "free", ...overrides };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "15m" } as any);
}

function getRefreshToken(): string {
  const payload = { sub: USER_ID, phone: mockUser.phone, plan: "free" };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: "30d" } as any);
}

const app = createApp();

beforeEach(() => {
  vi.clearAllMocks();
});

// ═══════════════════════════════════════════════════════════
//  1. HEALTH CHECK
// ═══════════════════════════════════════════════════════════
describe("1. Health Check", () => {
  it("GET /health returns system status", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("ok");
    expect(res.body.data.dependencies).toBeDefined();
  });
});

// ═══════════════════════════════════════════════════════════
//  2. AUTH FLOW
// ═══════════════════════════════════════════════════════════
describe("2. Auth Flow", () => {
  it("POST /api/v1/auth/otp/send - accepts valid phone (dev bypass)", async () => {
    const res = await request(app)
      .post("/api/v1/auth/otp/send")
      .send({ phone: "+15551234567" });
    expect(res.status).toBe(200);
    expect(res.body.data.ok).toBe(true);
  });

  it("POST /api/v1/auth/otp/send - rejects invalid phone", async () => {
    const res = await request(app)
      .post("/api/v1/auth/otp/send")
      .send({ phone: "invalid" });
    expect(res.status).toBe(400);
  });

  it("POST /api/v1/auth/otp/verify - accepts dev code and returns JWT for new user", async () => {
    (prisma.user.findUnique as any).mockResolvedValueOnce(null);
    (prisma.user.create as any).mockResolvedValueOnce({
      id: USER_ID, phone: "+15551234567", displayName: null, plan: "free",
    });
    (prisma.user.update as any).mockResolvedValueOnce({ id: USER_ID, lastActiveAt: new Date() });

    const res = await request(app)
      .post("/api/v1/auth/otp/verify")
      .send({ phone: "+15551234567", code: "123456" });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.refresh_token).toBeTruthy();
    expect(res.body.data.user.is_new_user).toBe(true);
    expect(res.body.data.user.phone).toBe("+15551234567");
  });

  it("POST /api/v1/auth/otp/verify - rejects wrong code", async () => {
    const res = await request(app)
      .post("/api/v1/auth/otp/verify")
      .send({ phone: "+15551234567", code: "000000" });
    expect(res.status).toBe(401);
  });

  it("POST /api/v1/auth/refresh - returns new tokens for valid refresh token", async () => {
    const refreshToken = getRefreshToken();
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refresh_token: refreshToken });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.refresh_token).toBeTruthy();
  });

  it("POST /api/v1/auth/refresh - returns 401 for invalid token", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refresh_token: "not-a-valid-jwt" });
    expect(res.status).toBe(401);
  });

  it("GET /api/v1/users/me - returns user profile with valid token", async () => {
    (prisma.user.findUnique as any).mockResolvedValue(mockUser);
    (prisma.goal.count as any).mockResolvedValueOnce(5).mockResolvedValueOnce(3);

    const res = await request(app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(USER_ID);
    expect(res.body.data.display_name).toBe("Test User");
    expect(res.body.data.group_count).toBe(1);
  });

  it("GET /api/v1/users/me - returns 401 without auth", async () => {
    const res = await request(app).get("/api/v1/users/me");
    expect(res.status).toBe(401);
  });

  it("PATCH /api/v1/users/me - updates user preferences", async () => {
    (prisma.user.update as any).mockResolvedValue({
      id: USER_ID, displayName: "Updated Name", timezone: "America/New_York",
    });

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .send({
        display_name: "Updated Name",
        timezone: "America/New_York",
        preferences: { nudge_schedule: "gentle", max_daily_nudges: 5, notification_channels: ["push", "whatsapp"] },
      });
    expect(res.status).toBe(200);
    expect(res.body.data.display_name).toBe("Updated Name");
  });

  it("GET /api/v1/users/me/export - exports all user data", async () => {
    (prisma.user.findUnique as any).mockResolvedValue(mockUser);
    (prisma.goal.findMany as any).mockResolvedValue([
      { id: GOAL_ID, title: "Test Goal", status: "active", progress: 0.5, tasks: [{ id: TASK_ID_1, title: "Task 1", status: "done", priority: "high" }] },
    ]);
    (prisma.groupMember.findMany as any).mockResolvedValue([
      { role: "owner", group: { id: GROUP_ID, displayName: "Test Group", platform: "whatsapp" } },
    ]);
    (prisma.nudge.findMany as any).mockResolvedValue([
      { id: NUDGE_ID, nudgeType: "check_in", status: "sent", content: "Hey!", sentAt: new Date() },
    ]);

    const res = await request(app)
      .get("/api/v1/users/me/export")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.profile).toBeDefined();
    expect(res.body.data.groups).toHaveLength(1);
    expect(res.body.data.goals).toHaveLength(1);
    expect(res.body.data.nudges).toHaveLength(1);
  });

  it("DELETE /api/v1/users/me - soft-deletes user", async () => {
    (prisma.user.update as any).mockResolvedValue({ id: USER_ID, deletedAt: new Date() });

    const res = await request(app)
      .delete("/api/v1/users/me")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.deleted).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════
//  3. GROUP MANAGEMENT
// ═══════════════════════════════════════════════════════════
describe("3. Group Management", () => {
  it("POST /api/v1/groups - creates a new group", async () => {
    (prisma.group.create as any).mockResolvedValue({
      id: GROUP_ID, displayName: "Dev Team", platform: "slack", platformGroupId: "C12345", language: "en",
    });

    const res = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-group-create-001")
      .send({ display_name: "Dev Team", platform: "slack", platform_group_id: "C12345" });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBe(GROUP_ID);
    expect(res.body.data.display_name).toBe("Dev Team");
  });

  it("GET /api/v1/groups - lists user groups with counts", async () => {
    (prisma.group.findMany as any).mockResolvedValue([
      {
        id: GROUP_ID, displayName: "Dev Team", platform: "slack", platformGroupId: "C12345",
        language: "en", goalCount: 3, memberCount: 5, lastActiveAt: new Date(),
        members: [{ role: "owner" }],
        _count: { goals: 3, members: 5 },
      },
    ]);

    const res = await request(app)
      .get("/api/v1/groups")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].goal_count).toBe(3);
    expect(res.body.data[0].my_role).toBe("owner");
  });

  it("GET /api/v1/groups/:id - returns group detail with members and goals", async () => {
    (prisma.group.findUnique as any).mockResolvedValue({
      id: GROUP_ID, displayName: "Dev Team", platform: "slack", language: "en",
      goalCount: 3, memberCount: 5, lastActiveAt: new Date(), settings: {},
      toneProfile: { formality: 0.7, enthusiasm: 0.5, directness: 0.8, humor: 0.3, emojiFrequency: 0.2, slangTerms: [] },
      goals: [
        { id: GOAL_ID, title: "Launch Q3", status: "active", progress: 0.4, deadline: new Date("2026-09-01") },
      ],
      members: [
        { user: { id: USER_ID, displayName: "Test User", avatarUrl: null }, role: "owner", responseRate: 0.9 },
        { user: { id: "user-002", displayName: "Jane", avatarUrl: null }, role: "member", responseRate: 0.7 },
      ],
    });

    const res = await request(app)
      .get(`/api/v1/groups/${GROUP_ID}`)
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.display_name).toBe("Dev Team");
    expect(res.body.data.members).toHaveLength(2);
    expect(res.body.data.goals).toHaveLength(1);
    expect(res.body.data.tone_profile).toBeDefined();
  });

  it("GET /api/v1/groups/:id - returns 404 for missing group", async () => {
    (prisma.group.findUnique as any).mockResolvedValue(null);

    const res = await request(app)
      .get("/api/v1/groups/nonexistent")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(404);
  });

  it("PATCH /api/v1/groups/:id - updates group settings", async () => {
    (prisma.group.update as any).mockResolvedValue({
      id: GROUP_ID, displayName: "Dev Team Renamed",
    });

    const res = await request(app)
      .patch(`/api/v1/groups/${GROUP_ID}`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .send({ display_name: "Dev Team Renamed" });
    expect(res.status).toBe(200);
    expect(res.body.data.display_name).toBe("Dev Team Renamed");
  });
});

// ═══════════════════════════════════════════════════════════
//  4. GOAL LIFECYCLE (FULL)
// ═══════════════════════════════════════════════════════════
describe("4. Goal Lifecycle", () => {
  it("POST /api/v1/goals - creates a goal with decomposition", async () => {
    (prisma.group.findUnique as any).mockResolvedValue({ id: GROUP_ID, displayName: "Dev Team" });
    (prisma.goal.create as any).mockResolvedValue({
      id: GOAL_ID, title: "Launch MVP", status: "active", progress: 0, goalType: "project",
    });
    (prisma.group.update as any).mockResolvedValue({});
    (prisma.task.createMany as any).mockResolvedValue({ count: 3 });
    (prisma.task.findMany as any).mockResolvedValue([
      { id: TASK_ID_1, title: "Research options", assigneeId: null, status: "pending", priority: "high" },
      { id: TASK_ID_2, title: "Make decision", assigneeId: null, status: "pending", priority: "medium" },
      { id: TASK_ID_3, title: "Execute plan", assigneeId: null, status: "pending", priority: "medium" },
    ]);

    const res = await request(app)
      .post("/api/v1/goals")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-goal-create-001")
      .send({
        group_id: GROUP_ID,
        title: "Launch MVP",
        description: "Get the MVP out the door",
        goal_type: "project",
        priority: "high",
        deadline: "2026-09-01T00:00:00.000Z",
        decompose: true,
      });
    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe("Launch MVP");
    expect(res.body.data.tasks).toHaveLength(3);
  });

  it("POST /api/v1/goals - creates a goal without decomposition", async () => {
    (prisma.group.findUnique as any).mockResolvedValue({ id: GROUP_ID, displayName: "Dev Team" });
    (prisma.goal.create as any).mockResolvedValue({
      id: "goal-no-decomp", title: "Simple Goal", status: "active", progress: 0,
    });
    (prisma.group.update as any).mockResolvedValue({});
    (prisma.task.findMany as any).mockResolvedValue([]);

    const res = await request(app)
      .post("/api/v1/goals")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-goal-simple-001")
      .send({ group_id: GROUP_ID, title: "Simple Goal", decompose: false });
    expect(res.status).toBe(201);
  });

  it("GET /api/v1/goals - lists goals with progress", async () => {
    (prisma.goal.findMany as any).mockResolvedValue([
      {
        id: GOAL_ID, groupId: GROUP_ID, title: "Launch MVP", description: null,
        deadline: new Date("2026-09-01"), priority: "high", status: "active",
        goalType: "project", createdAt: new Date(),
        group: { id: GROUP_ID, displayName: "Dev Team" },
        tasks: [
          { id: TASK_ID_1, status: "done", assigneeId: USER_ID },
          { id: TASK_ID_2, status: "in_progress", assigneeId: USER_ID },
          { id: TASK_ID_3, status: "pending", assigneeId: null },
        ],
      },
    ]);
    (prisma.goal.count as any).mockResolvedValue(1);

    const res = await request(app)
      .get("/api/v1/goals")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].task_count).toBe(3);
    expect(res.body.data[0].progress).toBeCloseTo(1 / 3);
    expect(res.body.data[0].my_task_count).toBe(2);
  });

  it("GET /api/v1/goals/:id - returns full goal detail with tasks and nudges", async () => {
    (prisma.goal.findUnique as any).mockResolvedValue({
      id: GOAL_ID, groupId: GROUP_ID, title: "Launch MVP", description: "Details",
      deadline: new Date("2026-09-01"), priority: "high", status: "active",
      goalType: "project", createdAt: new Date(), completedAt: null,
      group: { id: GROUP_ID, displayName: "Dev Team", platform: "slack" },
      stateMachine: { id: "sm-1", currentState: "in_progress", transitions: [{ from: "assigned", to: "in_progress", at: new Date() }] },
      tasks: [
        { id: TASK_ID_1, title: "Research", assignee: { id: USER_ID, displayName: "Test User" }, status: "done", dependsOn: [], priority: "high", integration: null, completedAt: new Date(), sortOrder: 0, assigneeId: USER_ID, goalId: GOAL_ID, description: "", createdAt: new Date() },
        { id: TASK_ID_2, title: "Decide", assignee: { id: USER_ID, displayName: "Test User" }, status: "in_progress", dependsOn: [], priority: "medium", integration: null, completedAt: null, sortOrder: 1, assigneeId: USER_ID, goalId: GOAL_ID, description: "", createdAt: new Date() },
        { id: TASK_ID_3, title: "Execute", assignee: null, status: "pending", dependsOn: [TASK_ID_2], priority: "medium", integration: null, completedAt: null, sortOrder: 2, assigneeId: null, goalId: GOAL_ID, description: "", createdAt: new Date() },
      ],
      nudges: [
        { id: NUDGE_ID, nudgeType: "check_in", status: "sent", effectiveness: 0.7, sentAt: new Date() },
      ],
    });

    const res = await request(app)
      .get(`/api/v1/goals/${GOAL_ID}`)
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe("Launch MVP");
    expect(res.body.data.tasks).toHaveLength(3);
    expect(res.body.data.state_machine).toBeDefined();
    expect(res.body.data.state_machine.current_state).toBe("in_progress");
    expect(res.body.data.nudges).toHaveLength(1);
  });

  it("PATCH /api/v1/goals/:id - updates goal metadata", async () => {
    (prisma.goal.update as any).mockResolvedValue({ id: GOAL_ID, status: "active" });

    const res = await request(app)
      .patch(`/api/v1/goals/${GOAL_ID}`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .send({ title: "Launch MVP v2", priority: "critical" });
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(GOAL_ID);
  });
});

// ═══════════════════════════════════════════════════════════
//  5. TASK MANAGEMENT
// ═══════════════════════════════════════════════════════════
describe("5. Task Management", () => {
  it("POST /api/v1/tasks/goals/:goalId/tasks - creates a task", async () => {
    (prisma.goal.findUnique as any).mockResolvedValue({ id: GOAL_ID, title: "Launch MVP" });
    (prisma.task.findFirst as any).mockResolvedValue({ sortOrder: 2 });
    (prisma.task.create as any).mockResolvedValue({
      id: TASK_ID_3, title: "Write tests", status: "pending",
    });

    const res = await request(app)
      .post(`/api/v1/tasks/goals/${GOAL_ID}/tasks`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-task-create-001")
      .send({ title: "Write tests", priority: "high", depends_on: [] });
    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe("Write tests");
  });

  it("GET /api/v1/tasks/goals/:goalId/tasks - lists tasks for a goal", async () => {
    (prisma.task.findMany as any).mockResolvedValue([
      { id: TASK_ID_1, title: "Research", assignee: { id: USER_ID, name: "Test User" }, status: "done", priority: "high", dependsOn: [], integration: null, completedAt: new Date() },
      { id: TASK_ID_2, title: "Decide", assignee: { id: USER_ID, name: "Test User" }, status: "in_progress", priority: "medium", dependsOn: [], integration: null, completedAt: null },
    ]);

    const res = await request(app)
      .get(`/api/v1/tasks/goals/${GOAL_ID}/tasks`)
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
  });

  it("PATCH /api/v1/tasks/:id - updates task to in_progress", async () => {
    (prisma.task.update as any).mockResolvedValue({
      id: TASK_ID_1, goalId: GOAL_ID, status: "in_progress",
    });

    const res = await request(app)
      .patch(`/api/v1/tasks/${TASK_ID_1}`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .send({ status: "in_progress" });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("in_progress");
  });

  it("PATCH /api/v1/tasks/:id - completes a task and auto-updates goal progress", async () => {
    (prisma.task.update as any).mockResolvedValue({
      id: TASK_ID_1, goalId: GOAL_ID, status: "done", completedAt: new Date(),
    });
    (prisma.task.findMany as any)
      .mockResolvedValueOnce([
        { status: "done" }, { status: "in_progress" }, { status: "pending" },
      ])
      .mockResolvedValueOnce([]);

    (prisma.goal.update as any).mockResolvedValue({});

    const res = await request(app)
      .patch(`/api/v1/tasks/${TASK_ID_1}`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .send({ status: "done" });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("done");
    expect(res.body.data.unblocked_tasks).toBeDefined();
  });

  it("POST /api/v1/tasks/:id/complete - alternate complete endpoint", async () => {
    (prisma.task.update as any).mockResolvedValue({
      id: TASK_ID_2, goalId: GOAL_ID, status: "done", completedAt: new Date(),
    });
    (prisma.task.findMany as any).mockResolvedValue([
      { status: "done" }, { status: "done" }, { status: "pending" },
    ]);
    (prisma.goal.update as any).mockResolvedValue({});

    const res = await request(app)
      .post(`/api/v1/tasks/${TASK_ID_2}/complete`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-task-complete-001");
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("done");
  });
});

// ═══════════════════════════════════════════════════════════
//  6. GOAL COMPLETION
// ═══════════════════════════════════════════════════════════
describe("6. Goal Completion", () => {
  it("POST /api/v1/goals/:id/complete - completes a goal when all tasks done", async () => {
    (prisma.goal.findUnique as any).mockResolvedValue({
      id: GOAL_ID, title: "Launch MVP", deadline: new Date("2026-09-01"),
      createdAt: new Date("2026-06-01"),
      tasks: [
        { id: TASK_ID_1, status: "done", completedAt: new Date(), deadline: null, goalId: GOAL_ID, title: "Task 1" },
        { id: TASK_ID_2, status: "done", completedAt: new Date(), deadline: null, goalId: GOAL_ID, title: "Task 2" },
        { id: TASK_ID_3, status: "done", completedAt: new Date(), deadline: null, goalId: GOAL_ID, title: "Task 3" },
      ],
    });
    (prisma.goal.update as any).mockResolvedValue({
      id: GOAL_ID, status: "completed", completedAt: new Date(), progress: 1.0,
    });

    const res = await request(app)
      .post(`/api/v1/goals/${GOAL_ID}/complete`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-goal-complete-001");
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("completed");
    expect(res.body.data.celebration).toBeDefined();
    expect(res.body.data.celebration.stats.total_tasks).toBe(3);
  });

  it("POST /api/v1/goals/:id/complete - rejects when tasks remain", async () => {
    (prisma.goal.findUnique as any).mockResolvedValue({
      id: GOAL_ID, title: "Launch MVP",
      tasks: [
        { id: TASK_ID_1, status: "done" },
        { id: TASK_ID_2, status: "pending" },
      ],
    });

    const res = await request(app)
      .post(`/api/v1/goals/${GOAL_ID}/complete`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-goal-fail-001");
    expect(res.status).toBe(422);
  });
});

// ═══════════════════════════════════════════════════════════
//  7. NUDGE SYSTEM
// ═══════════════════════════════════════════════════════════
describe("7. Nudge System", () => {
  it("GET /api/v1/nudges - lists nudges for the user", async () => {
    (prisma.nudge.findMany as any).mockResolvedValue([
      { id: NUDGE_ID, goalId: GOAL_ID, nudgeType: "check_in", channel: "dm", content: "Hey! Progress update?", status: "sent", effectiveness: 0.7, sentAt: new Date(), readAt: null, clickedAt: null, goal: { title: "Launch MVP" } },
      { id: "nudge-002", goalId: GOAL_ID, nudgeType: "deadline_warning", channel: "dm", content: "2 days left!", status: "sent", effectiveness: 0.0, sentAt: new Date(), readAt: null, clickedAt: null, goal: { title: "Launch MVP" } },
    ]);

    const res = await request(app)
      .get("/api/v1/nudges")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].goal_title).toBe("Launch MVP");
  });

  it("POST /api/v1/nudges/:id/effect - records nudge effectiveness", async () => {
    (prisma.nudge.update as any).mockResolvedValue({
      id: NUDGE_ID, effectiveness: 1.0,
    });

    const res = await request(app)
      .post(`/api/v1/nudges/${NUDGE_ID}/effect`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-nudge-eff-001")
      .send({ follow_up_action: "task_completed", follow_up_task_id: TASK_ID_1, user_rating: 5 });
    expect(res.status).toBe(200);
    expect(res.body.data.effectiveness).toBe(1.0);
  });

  it("POST /api/v1/nudges/:id/effect - records dismissed", async () => {
    (prisma.nudge.update as any).mockResolvedValue({
      id: NUDGE_ID, effectiveness: 0,
    });

    const res = await request(app)
      .post(`/api/v1/nudges/${NUDGE_ID}/effect`)
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-nudge-eff-002")
      .send({ follow_up_action: "dismissed" });
    expect(res.status).toBe(200);
    expect(res.body.data.effectiveness).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════
//  8. ANALYTICS
// ═══════════════════════════════════════════════════════════
describe("8. Analytics", () => {
  it("GET /api/v1/analytics/goals - returns goal analytics", async () => {
    (prisma.goal.count as any)
      .mockResolvedValueOnce(10)  // totalGoals
      .mockResolvedValueOnce(3)   // completedGoals
      .mockResolvedValueOnce(7)   // activeGoals
      .mockResolvedValueOnce(2);  // overdueGoals
    (prisma.nudge.aggregate as any).mockResolvedValue({ _avg: { effectiveness: 0.65 } });
    (prisma.task.findMany as any).mockResolvedValue([
      { title: "Waiting on design" },
      { title: "Waiting on design" },
      { title: "Blocked by API" },
    ]);
    (prisma.goal.findMany as any).mockResolvedValue([
      { createdAt: new Date("2026-05-01"), status: "active" },
      { createdAt: new Date("2026-05-15"), status: "completed" },
    ]);

    const res = await request(app)
      .get("/api/v1/analytics/goals")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.total_goals).toBe(10);
    expect(res.body.data.completed_goals).toBe(3);
    expect(res.body.data.nudge_effectiveness.check_in).toBe(0.65);
    expect(res.body.data.top_blockers).toHaveLength(2);
    expect(res.body.data.trend).toBeDefined();
  });

  it("GET /api/v1/analytics/team - returns team analytics", async () => {
    (prisma.groupMember.findMany as any).mockResolvedValue([
      { userId: USER_ID, responseRate: 0.9, user: { id: USER_ID, displayName: "Test User" } },
      { userId: "user-002", responseRate: 0.7, user: { id: "user-002", displayName: "Jane" } },
    ]);

    const res = await request(app)
      .get("/api/v1/analytics/team")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.active_users).toBe(2);
    expect(res.body.data.avg_response_rate).toBe(0.8);
  });
});

// ═══════════════════════════════════════════════════════════
//  9. INTEGRATION ROUTES
// ═══════════════════════════════════════════════════════════
describe("9. Integrations", () => {
  it("POST /api/v1/integrations/:provider/search - external API search", async () => {
    const res = await request(app)
      .post("/api/v1/integrations/google_flights/search")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-int-001")
      .send({ origin: "JFK", destination: "LAX", date: "2026-07-15" });
    expect(res.status).toBe(200);
  });
});

// ═══════════════════════════════════════════════════════════
//  10. GOAL DECOMPOSE (standalone)
// ═══════════════════════════════════════════════════════════
describe("11. Goal Decompose", () => {
  it("POST /api/v1/goals/decompose - decomposes a goal into tasks", async () => {
    const res = await request(app)
      .post("/api/v1/goals/decompose")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .set("X-Idempotency-Key", "userflow-decompose-001")
      .send({ title: "Plan a trip to Japan", description: "10-day itinerary", goal_type: "travel" });
    expect(res.status).toBe(200);
    expect(res.body.data.tasks).toBeDefined();
    expect(res.body.data.tasks.length).toBeGreaterThanOrEqual(1);
  });
});

// ═══════════════════════════════════════════════════════════
//  11. ERROR HANDLING
// ═══════════════════════════════════════════════════════════
describe("12. Error Handling", () => {
  it("returns 404 for unknown routes", async () => {
    const res = await request(app)
      .get("/api/v1/nonexistent")
      .set("Authorization", `Bearer ${getAuthToken()}`);
    expect(res.status).toBe(404);
    expect(res.body.errors[0].code).toBe("NOT_FOUND");
  });

  it("returns 401 for expired/invalid JWT", async () => {
    const res = await request(app)
      .get("/api/v1/goals")
      .set("Authorization", "Bearer invalid.jwt.token");
    expect(res.status).toBe(401);
  });

  it("returns 400 for missing required fields", async () => {
    const res = await request(app)
      .post("/api/v1/auth/otp/send")
      .send({});
    expect(res.status).toBe(400);
  });

  it("requires idempotency key on POST routes", async () => {
    const res = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .send({ display_name: "Test", platform: "slack", platform_group_id: "C123" });
    expect(res.status).toBe(400);
    expect(res.body.errors[0].code).toMatch(/idempotency|IDEMPOTENCY|VALIDATION_ERROR/i);
  });

  it("PATCH /api/v1/tasks/:id - rejects invalid status transition", async () => {
    const res = await request(app)
      .patch("/api/v1/tasks/invalid-id")
      .set("Authorization", `Bearer ${getAuthToken()}`)
      .send({ status: "invalid_status" });
    expect(res.status).toBe(400);
  });
});
