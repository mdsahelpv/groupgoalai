import { PrismaClient } from "@prisma/client";

export const mockGoalId = "00000000-0000-0000-0000-000000000001";
export const mockUserId = "00000000-0000-0000-0000-000000000002";
export const mockGroupId = "00000000-0000-0000-0000-000000000003";
export const mockStateMachineId = "00000000-0000-0000-0000-000000000004";
export const mockTaskId1 = "00000000-0000-0000-0000-000000000010";
export const mockTaskId2 = "00000000-0000-0000-0000-000000000011";

export function createMockGoal(overrides: Partial<any> = {}) {
  return {
    id: mockGoalId,
    groupId: mockGroupId,
    creatorId: mockUserId,
    title: "Test Goal",
    description: "A test goal for unit tests",
    deadline: new Date("2026-07-01"),
    priority: "medium",
    goalType: "custom",
    stateMachineId: mockStateMachineId,
    status: "active",
    progress: 0,
    completionCriteria: {},
    createdAt: new Date(),
    completedAt: null,
    ...overrides,
  };
}

export function createMockTask(overrides: Partial<any> = {}) {
  return {
    id: mockTaskId1,
    goalId: mockGoalId,
    assigneeId: mockUserId,
    title: "Test Task",
    description: "A test task",
    priority: "medium",
    status: "pending",
    dependsOn: [],
    integration: null,
    sortOrder: 0,
    createdAt: new Date(),
    completedAt: null,
    ...overrides,
  };
}

export function createMockStateMachine(overrides: Partial<any> = {}) {
  return {
    id: mockStateMachineId,
    goalId: mockGoalId,
    stateDefinitionId: mockUserId,
    currentState: "created",
    transitions: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    stateDefinition: {
      id: mockUserId,
      goalType: "custom",
      states: [
        { name: "created", allowedTransitions: ["assigned", "cancelled"], triggers: ["manual"] },
        { name: "assigned", allowedTransitions: ["in_progress", "cancelled"], triggers: ["tasks_assigned"] },
        { name: "in_progress", allowedTransitions: ["completed", "blocked", "cancelled"], triggers: ["work_started"] },
        { name: "blocked", allowedTransitions: ["in_progress", "cancelled"], triggers: ["unblocked"] },
        { name: "completed", allowedTransitions: [], triggers: ["all_done"] },
        { name: "cancelled", allowedTransitions: [], triggers: ["manual"] },
      ],
      createdAt: new Date(),
    },
    ...overrides,
  };
}

export function createMockUser(overrides: Partial<any> = {}) {
  return {
    id: mockUserId,
    phone: "+15550000001",
    displayName: "Test User",
    email: null,
    avatarUrl: null,
    timezone: "UTC",
    toneProfileId: null,
    preferences: {
      nudgeSchedule: "default",
      quietHoursStart: "22:00",
      quietHoursEnd: "08:00",
      maxDailyNudges: 3,
      notificationChannels: ["push", "whatsapp"],
    },
    platformIds: {},
    plan: "free",
    consentOptIn: true,
    createdAt: new Date(),
    lastActiveAt: new Date(),
    deletedAt: null,
    ...overrides,
  };
}

export async function seedTestData(prisma: PrismaClient) {
  await prisma.stateDefinition.upsert({
    where: { goalType: "custom" },
    update: {},
    create: {
      id: mockUserId,
      goalType: "custom",
      states: [
        { name: "created", allowedTransitions: ["assigned", "cancelled"], triggers: ["manual"] },
        { name: "assigned", allowedTransitions: ["in_progress", "cancelled"], triggers: ["tasks_assigned"] },
        { name: "in_progress", allowedTransitions: ["completed", "blocked", "cancelled"], triggers: ["work_started"] },
        { name: "blocked", allowedTransitions: ["in_progress", "cancelled"], triggers: ["unblocked"] },
        { name: "completed", allowedTransitions: [], triggers: ["all_done"] },
        { name: "cancelled", allowedTransitions: [], triggers: ["manual"] },
      ],
    },
  });
}
