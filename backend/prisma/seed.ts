import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // ─── State Definitions ───────────────────────────────────────────
  const travelStates = await prisma.stateDefinition.upsert({
    where: { goalType: "travel" },
    update: {},
    create: {
      goalType: "travel",
      states: [
        { name: "created", allowedTransitions: ["planning", "cancelled"], triggers: ["manual"] },
        { name: "planning", allowedTransitions: ["booking", "cancelled"], triggers: ["tasks_assigned"] },
        { name: "booking", allowedTransitions: ["confirmed", "cancelled"], triggers: ["flights_booked"] },
        { name: "confirmed", allowedTransitions: ["in_progress", "cancelled"], triggers: ["all_booked"] },
        { name: "in_progress", allowedTransitions: ["completed", "cancelled"], triggers: ["trip_started"] },
        { name: "completed", allowedTransitions: [], triggers: ["trip_ended"] },
        { name: "cancelled", allowedTransitions: [], triggers: ["manual"] },
      ],
    },
  });

  const projectStates = await prisma.stateDefinition.upsert({
    where: { goalType: "project" },
    update: {},
    create: {
      goalType: "project",
      states: [
        { name: "created", allowedTransitions: ["scoping", "cancelled"], triggers: ["manual"] },
        { name: "scoping", allowedTransitions: ["in_progress", "cancelled"], triggers: ["tasks_assigned"] },
        { name: "in_progress", allowedTransitions: ["review", "blocked", "cancelled"], triggers: ["work_started"] },
        { name: "blocked", allowedTransitions: ["in_progress", "cancelled"], triggers: ["dependency_met"] },
        { name: "review", allowedTransitions: ["completed", "in_progress"], triggers: ["all_done"] },
        { name: "completed", allowedTransitions: [], triggers: ["approved"] },
        { name: "cancelled", allowedTransitions: [], triggers: ["manual"] },
      ],
    },
  });

  const fitnessStates = await prisma.stateDefinition.upsert({
    where: { goalType: "fitness" },
    update: {},
    create: {
      goalType: "fitness",
      states: [
        { name: "created", allowedTransitions: ["active", "cancelled"], triggers: ["manual"] },
        { name: "active", allowedTransitions: ["maintenance", "completed", "cancelled"], triggers: ["week_1_complete"] },
        { name: "maintenance", allowedTransitions: ["active", "completed"], triggers: ["streak_established"] },
        { name: "completed", allowedTransitions: [], triggers: ["goal_met"] },
        { name: "cancelled", allowedTransitions: [], triggers: ["manual"] },
      ],
    },
  });

  // Seed more goal types
  const types = [
    {
      goalType: "finance",
      states: [
        { name: "created", allowedTransitions: ["planning", "cancelled"], triggers: ["manual"] },
        { name: "planning", allowedTransitions: ["saving", "cancelled"], triggers: ["budget_set"] },
        { name: "saving", allowedTransitions: ["completed", "cancelled"], triggers: ["target_reached"] },
        { name: "completed", allowedTransitions: [], triggers: ["goal_met"] },
        { name: "cancelled", allowedTransitions: [], triggers: ["manual"] },
      ],
    },
    {
      goalType: "event",
      states: [
        { name: "created", allowedTransitions: ["planning", "cancelled"], triggers: ["manual"] },
        { name: "planning", allowedTransitions: ["booking", "cancelled"], triggers: ["venue_booked"] },
        { name: "booking", allowedTransitions: ["confirmed", "cancelled"], triggers: ["vendors_confirmed"] },
        { name: "confirmed", allowedTransitions: ["in_progress", "cancelled"], triggers: ["all_booked"] },
        { name: "in_progress", allowedTransitions: ["completed", "cancelled"], triggers: ["event_started"] },
        { name: "completed", allowedTransitions: [], triggers: ["event_ended"] },
        { name: "cancelled", allowedTransitions: [], triggers: ["manual"] },
      ],
    },
    {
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
  ];

  for (const t of types) {
    await prisma.stateDefinition.upsert({
      where: { goalType: t.goalType },
      update: {},
      create: t,
    });
  }

  console.log("  ✅ State definitions seeded");

  // ─── Demo User (development only) ────────────────────────────────
  if (process.env.NODE_ENV === "development") {
    const user = await prisma.user.upsert({
      where: { phone: "+15550000000" },
      update: {},
      create: {
        phone: "+15550000000",
        displayName: "Demo User",
        timezone: "America/New_York",
        plan: "premium",
        consentOptIn: true,
        preferences: {
          nudgeSchedule: "default",
          quietHoursStart: "22:00",
          quietHoursEnd: "08:00",
          maxDailyNudges: 3,
          notificationChannels: ["push", "whatsapp"],
        },
      },
    });

    const toneProfile = await prisma.toneProfile.upsert({
      where: { targetType_targetId: { targetType: "user", targetId: user.id } },
      update: {},
      create: {
        targetType: "user",
        targetId: user.id,
        formality: 0.4,
        enthusiasm: 0.7,
        directness: 0.6,
        humor: 0.8,
        emojiFrequency: 0.6,
        slangTerms: ["vibe", "slay", "no cap"],
        commonPhrases: ["let's go", "bet"],
        sampleCount: 50,
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { toneProfileId: toneProfile.id },
    });

    console.log("  ✅ Demo user created: +15550000000");
  }

  console.log("✅ Seeding complete");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
