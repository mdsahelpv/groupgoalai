import "dotenv/config";
import { prisma } from "../src/config/database";
import { logger } from "../src/utils/logger";

async function seed() {
  logger.info("Seeding database...");

  // ─── Users ──────────────────────────────────────────
  const user1 = await prisma.user.upsert({
    where: { phone: "+15550000001" },
    update: {},
    create: {
      phone: "+15550000001",
      displayName: "Alice",
      email: "alice@example.com",
      timezone: "America/New_York",
      plan: "premium",
      platformIds: { telegram: "111111", slack: "U111111" },
      preferences: { nudge_schedule: "default", quiet_hours_start: "22:00", quiet_hours_end: "08:00", max_daily_nudges: 3, notification_channels: ["telegram", "push"] },
      consentOptIn: true,
    },
  });

  const user2 = await prisma.user.upsert({
    where: { phone: "+15550000002" },
    update: {},
    create: {
      phone: "+15550000002",
      displayName: "Bob",
      email: "bob@example.com",
      timezone: "America/Los_Angeles",
      plan: "free",
      platformIds: { telegram: "222222" },
      preferences: { nudge_schedule: "gentle", quiet_hours_start: "21:00", quiet_hours_end: "09:00", max_daily_nudges: 1, notification_channels: ["telegram"] },
      consentOptIn: true,
    },
  });

  const user3 = await prisma.user.upsert({
    where: { phone: "+15550000003" },
    update: {},
    create: {
      phone: "+15550000003",
      displayName: "Charlie",
      email: "charlie@example.com",
      timezone: "Europe/London",
      plan: "free",
      platformIds: { telegram: "333333" },
      preferences: { nudge_schedule: "aggressive", quiet_hours_start: "23:00", quiet_hours_end: "07:00", max_daily_nudges: 5, notification_channels: ["telegram", "push"] },
      consentOptIn: true,
    },
  });

  // ─── Groups ─────────────────────────────────────────
  const group1 = await prisma.group.upsert({
    where: { platformGroupId_platform: { platformGroupId: "trip_cancun_2026", platform: "telegram" } },
    update: {},
    create: {
      platformGroupId: "trip_cancun_2026",
      platform: "telegram",
      displayName: "Cancun Trip 2026",
      language: "en",
      memberCount: 3,
    },
  });

  const group2 = await prisma.group.upsert({
    where: { platformGroupId_platform: { platformGroupId: "startup_launch", platform: "telegram" } },
    update: {},
    create: {
      platformGroupId: "startup_launch",
      platform: "telegram",
      displayName: "Startup Launch Team",
      language: "en",
      memberCount: 2,
    },
  });

  // ─── Group memberships ──────────────────────────────
  await prisma.groupMember.createMany({ data: [
    { groupId: group1.id, userId: user1.id, role: "admin" },
    { groupId: group1.id, userId: user2.id, role: "member" },
    { groupId: group1.id, userId: user3.id, role: "member" },
    { groupId: group2.id, userId: user1.id, role: "admin" },
    { groupId: group2.id, userId: user2.id, role: "member" },
  ], skipDuplicates: true });

  // ─── Goals ─────────────────────────────────────────
  const goal1 = await prisma.goal.create({
    data: {
      groupId: group1.id, creatorId: user1.id,
      title: "Plan Cancun Bachelor Party",
      description: "10-person trip June 15-20. Flights, hotel, restaurant, activities.",
      deadline: new Date("2026-06-01"), priority: "high", goalType: "travel", status: "active",
    },
  });

  const goal2 = await prisma.goal.create({
    data: {
      groupId: group2.id, creatorId: user1.id,
      title: "Launch MVP by July 1",
      description: "Ship v1.0 with core features: auth, goals, nudges, integrations.",
      deadline: new Date("2026-07-01"), priority: "critical", goalType: "project", status: "active",
    },
  });

  // ─── Tasks ─────────────────────────────────────────
  await prisma.task.createMany({ data: [
    { goalId: goal1.id, assigneeId: user1.id, title: "Book flights for everyone", status: "pending" },
    { goalId: goal1.id, assigneeId: user2.id, title: "Research all-inclusive resorts", status: "in_progress" },
    { goalId: goal1.id, assigneeId: user3.id, title: "Plan itinerary (activities)", status: "pending" },
    { goalId: goal1.id, assigneeId: user1.id, title: "Book restaurant for dinner", status: "pending" },
    { goalId: goal2.id, assigneeId: user1.id, title: "Complete auth service", status: "done", completedAt: new Date() },
    { goalId: goal2.id, assigneeId: user2.id, title: "Build goal CRUD endpoints", status: "in_progress" },
    { goalId: goal2.id, assigneeId: user1.id, title: "Wire up Stripe billing", status: "pending" },
    { goalId: goal2.id, assigneeId: user1.id, title: "Deploy staging environment", status: "pending" },
  ], skipDuplicates: true });

  // ─── Tone profiles ─────────────────────────────────
  await prisma.toneProfile.create({ data: {
    targetType: "group", targetId: group1.id,
    formality: 0.3, enthusiasm: 0.9, directness: 0.6, humor: 0.8,
    emojiFrequency: 0.7, slangTerms: ["vibe", "let's go", "slay", "no cap"], commonPhrases: ["let's get it", "we got this"],
    sampleCount: 150,
  } });

  await prisma.toneProfile.create({ data: {
    targetType: "group", targetId: group2.id,
    formality: 0.7, enthusiasm: 0.6, directness: 0.8, humor: 0.3,
    emojiFrequency: 0.2, slangTerms: [], commonPhrases: ["let's discuss", "action item", "EOD"],
    sampleCount: 200,
  } });

  // ─── Past nudges ───────────────────────────────────
  await prisma.nudge.createMany({ data: [
    { goalId: goal1.id, recipientId: user2.id, nudgeType: "check_in", channel: "dm", content: "Hey! How's the resort research going? Found any good options?", status: "clicked", effectivenessScore: 0.8, sentAt: new Date(Date.now() - 86400000) },
    { goalId: goal1.id, recipientId: user3.id, nudgeType: "check_in", channel: "group_dm", content: "Team! Don't forget to check the itinerary thread 👀", status: "sent", effectivenessScore: 0, sentAt: new Date(Date.now() - 172800000) },
    { goalId: goal2.id, recipientId: user2.id, nudgeType: "deadline_warning", channel: "dm", content: "🚨 MVP launch in 5 weeks! Goal CRUD endpoints are due this week.", status: "delivered", effectivenessScore: 0.5, sentAt: new Date(Date.now() - 43200000) },
  ], skipDuplicates: true });

  // ─── State Definitions ─────────────────────────────
  await prisma.stateDefinition.upsert({
    where: { goalType: "travel" },
    update: {},
    create: {
      goalType: "travel",
      states: [
        { name: "created", allowedTransitions: ["in_progress", "cancelled"] },
        { name: "in_progress", allowedTransitions: ["completed", "blocked", "cancelled"] },
        { name: "blocked", allowedTransitions: ["in_progress", "cancelled"] },
        { name: "completed", allowedTransitions: [] },
        { name: "cancelled", allowedTransitions: [] },
      ],
    },
  });

  await prisma.stateDefinition.upsert({
    where: { goalType: "project" },
    update: {},
    create: {
      goalType: "project",
      states: [
        { name: "created", allowedTransitions: ["in_progress", "cancelled"] },
        { name: "in_progress", allowedTransitions: ["completed", "blocked", "cancelled"] },
        { name: "blocked", allowedTransitions: ["in_progress", "cancelled"] },
        { name: "completed", allowedTransitions: [] },
        { name: "cancelled", allowedTransitions: [] },
      ],
    },
  });

  await prisma.stateDefinition.upsert({
    where: { goalType: "custom" },
    update: {},
    create: {
      goalType: "custom",
      states: [
        { name: "created", allowedTransitions: ["in_progress", "cancelled"] },
        { name: "in_progress", allowedTransitions: ["completed", "blocked", "cancelled"] },
        { name: "blocked", allowedTransitions: ["in_progress", "cancelled"] },
        { name: "completed", allowedTransitions: [] },
        { name: "cancelled", allowedTransitions: [] },
      ],
    },
  });

  logger.info("Seed complete!");
  await prisma.$disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
