import { prisma } from "../config/database";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { llmRouter } from "../llm/router";
import { buildIntentPrompt } from "../llm/prompts";
import { createGoal } from "./goal.service";
import { dispatchNudge } from "./notification.service";


interface ParsedMessage {
  platform: "whatsapp" | "telegram" | "slack" | "discord";
  platformUserId: string;
  platformGroupId?: string;
  text: string;
  displayName?: string;
  avatarUrl?: string;
}

function platformKey(p: string): string {
  if (p === "whatsapp") return "whatsapp";
  if (p === "telegram") return "telegram";
  if (p === "slack") return "slack";
  return "discord";
}

async function sendReply(platform: string, recipientId: string, text: string) {
  await dispatchNudge({
    platform: platform as any,
    recipientId,
    content: text,
  }).catch((err) => logger.error({ err, platform, recipientId }, "Failed to send reply"));
}

export async function orchestrateMessage(msg: ParsedMessage) {
  try {
    const user = await findOrCreateUser(msg);
    const group = msg.platformGroupId ? await findOrCreateGroup(msg, user.id) : null;

    const intent = await classifyIntent(msg.text);
    logger.info({ intent: intent.action, confidence: intent.confidence, userId: user.id }, "Message intent classified");

    let response: string;

    switch (intent.action) {
      case "CREATE_GOAL":
        response = await handleCreateGoal(msg, user, group?.id || null, intent);
        break;
      case "LIST_GOALS":
        response = await handleListGoals(msg, user, group?.id || null);
        break;
      case "COMPLETE_TASK":
        response = await handleCompleteTask(msg, user, intent);
        break;
      case "LIST_TASKS":
        response = await handleListTasks(msg, user, group?.id || null);
        break;
      case "CHECK_IN":
        response = await handleCheckIn(msg, user, group?.id || null);
        break;
      case "NUDGE_MEMBER":
        response = await handleNudgeMember(msg, user, group?.id || null, intent);
        break;
      case "HELP":
      case "START":
        response = await handleHelp();
        break;
      default:
        response = await handleGeneralChat(user, group?.id || null);
    }

    const recipient = msg.platformGroupId || msg.platformUserId;
    sendReply(msg.platform, recipient, response);
    return { text: response };
  } catch (err) {
    logger.error({ err, msg }, "Message orchestration failed");
    sendReply(msg.platform, msg.platformGroupId || msg.platformUserId,
      "Sorry, I hit an error processing that. Please try again!");
    return { text: "Error processing message" };
  }
}

async function classifyIntent(text: string): Promise<{ action: string; confidence: number; params?: any }> {
  const result = await llmRouter("intent", buildIntentPrompt(text, ""));
  return { action: result?.intent || "GENERAL_CHAT", confidence: result?.confidence || 0, params: result };
}

async function findOrCreateUser(msg: ParsedMessage) {
  const pKey = platformKey(msg.platform);
  let user = await prisma.user.findFirst({
    where: { platformIds: { path: [pKey], string_contains: msg.platformUserId } },
  });
  if (user) return user;

  user = await prisma.user.create({
    data: {
      phone: `${msg.platform}_${msg.platformUserId}`,
      displayName: msg.displayName || `${msg.platform}_user`,
      avatarUrl: msg.avatarUrl || null,
      platformIds: { [pKey]: msg.platformUserId },
      timezone: "UTC",
      plan: "free", // reserved for future use
    },
  });
  logger.info({ userId: user.id, platform: msg.platform }, "New user created from chat");
  return user;
}

async function findOrCreateGroup(msg: ParsedMessage, userId: string) {
  if (!msg.platformGroupId) return null;
  let group = await prisma.group.findFirst({
    where: { platformGroupId: msg.platformGroupId, platform: msg.platform },
  });
  if (group) return group;

  group = await prisma.group.create({
    data: { platformGroupId: msg.platformGroupId, platform: msg.platform, displayName: msg.platformGroupId, language: "en", memberCount: 1 },
  });
  await prisma.groupMember.create({ data: { groupId: group.id, userId, role: "admin" } });
  logger.info({ groupId: group.id, platform: msg.platform }, "New group created from chat");
  return group;
}

async function handleCreateGoal(msg: ParsedMessage, user: any, groupId: string | null, intent: any): Promise<string> {
  if (!groupId) return "You need to be in a group to set a goal. Add me to a group chat and try again!";

  const title = intent?.params?.title || msg.text.replace(/^(set|create|make|plan|add)\s*(a|an|the)?\s*(goal|task)?\s*(to|for|:)?\s*/i, "").trim();
  const deadline = intent?.params?.deadline || null;
  const priority = intent?.params?.priority || "medium";

  try {
    const goal = await createGoal({ group_id: groupId, title, deadline: deadline || undefined, priority, goal_type: "custom", creatorId: user.id, decompose: true });
    const tasks = await prisma.task.findMany({ where: { goalId: goal.id }, select: { id: true, title: true } });
    const taskList = tasks.map((t, i) => `${i + 1}. ${t.title}`).join("\n");
    return `✅ Goal set: *${title}*${deadline ? ` (due ${deadline})` : ""}\n\nHere are your tasks:\n${taskList}\n\nReply with "done: <task>" to mark tasks complete!`;
  } catch {
    return "Sorry, I couldn't create that goal. Please try again with more details.";
  }
}

async function handleListGoals(_msg: ParsedMessage, user: any, groupId: string | null): Promise<string> {
  const where: any = { status: "active", group: { members: { some: { userId: user.id } } } };
  if (groupId) where.groupId = groupId;

  const goals = await prisma.goal.findMany({
    where, include: { tasks: { select: { status: true } }, group: { select: { displayName: true } } }, take: 10,
  });

  if (goals.length === 0) return "No active goals. Say 'set a goal: do X by Y date' to get started!";

  const lines = goals.map((g) => {
    const total = g.tasks.length;
    const done = g.tasks.filter((t) => t.status === "done").length;
    return `• *${g.title}* (${g.group.displayName}) — ${done}/${total} tasks done`;
  });
  return `📋 *Your Active Goals*\n\n${lines.join("\n")}`;
}

async function handleCompleteTask(msg: ParsedMessage, user: any, intent: any): Promise<string> {
  const taskTitle = intent?.params?.taskTitle || msg.text.replace(/^(done|complete|finished|mark\s+done)\s*/i, "").trim();

  const task = await prisma.task.findFirst({
    where: { title: { contains: taskTitle, mode: "insensitive" }, assigneeId: user.id, status: { in: ["pending", "in_progress"] } },
    include: { goal: { select: { id: true, title: true, groupId: true } } },
  });

  if (!task) return `I couldn't find a pending task matching "${taskTitle}". Try checking your tasks with "list tasks".`;

  await prisma.task.update({ where: { id: task.id }, data: { status: "done", completedAt: new Date() } });

  const remaining = await prisma.task.count({ where: { goalId: task.goalId, status: { not: "done" } } });

  if (remaining === 0) {
    await prisma.goal.update({ where: { id: task.goalId }, data: { status: "completed", completedAt: new Date() } });
    if (msg.platformGroupId) {
      sendReply(msg.platform, msg.platformGroupId, `🎉 *Goal Complete!*\n\n"${task.goal.title}" is fully done! Great work team! 💪`);
    }
    return `✅ *${task.title}* marked done!\n🎉 All tasks complete — goal "${task.goal.title}" is finished!`;
  }

  return `✅ *${task.title}* marked done! ${remaining} task${remaining !== 1 ? "s" : ""} remaining.`;
}

async function handleListTasks(_msg: ParsedMessage, user: any, groupId: string | null): Promise<string> {
  const where: any = { assigneeId: user.id, status: { in: ["pending", "in_progress"] } };
  if (groupId) where.goal = { groupId };

  const tasks = await prisma.task.findMany({ where, include: { goal: { select: { title: true } } }, take: 20 });

  if (tasks.length === 0) return "No pending tasks. Great work! 🎉";
  const lines = tasks.map((t) => `• ${t.status === "in_progress" ? "🔄" : "📋"} *${t.title}* (${t.goal.title})`);
  return `📋 *Your Tasks*\n\n${lines.join("\n")}\n\nReply "done: <task>" to mark complete!`;
}

async function handleCheckIn(_msg: ParsedMessage, user: any, groupId: string | null): Promise<string> {
  const where: any = { status: "active", group: { members: { some: { userId: user.id } } } };
  if (groupId) where.groupId = groupId;

  const goals = await prisma.goal.findMany({
    where, include: { tasks: { where: { status: { not: "done" } }, select: { id: true, title: true } } }, take: 5,
  });

  if (goals.length === 0) return "No active goals. Set one with 'set a goal: ...'!";

  const parts: string[] = ["📊 *Check-in Report*"];
  for (const g of goals) {
    parts.push(`\n*${g.title}* — ${g.tasks.length} task${g.tasks.length !== 1 ? "s" : ""} remaining`);
    for (const t of g.tasks) parts.push(`   ⏳ ${t.title}`);
  }
  return parts.join("\n");
}

async function handleNudgeMember(msg: ParsedMessage, user: any, groupId: string | null, intent: any): Promise<string> {
  if (!groupId) return "Nudges work in group chats. Add me to a group first!";

  const targetName = intent?.params?.targetName || "";
  if (!targetName) return "Who should I nudge? Say 'nudge @name'.";

  const target = await prisma.user.findFirst({
    where: { groupMemberships: { some: { groupId } }, displayName: { contains: targetName.replace("@", ""), mode: "insensitive" } },
  });

  if (!target) return `I couldn't find "${targetName}" in this group.`;

  const task = await prisma.task.findFirst({
    where: { assigneeId: target.id, status: { in: ["pending", "in_progress"] }, goal: { groupId } },
    include: { goal: { select: { title: true } } },
  });

  if (task) {
    sendReply(msg.platform, msg.platformGroupId || msg.platformUserId,
      `👋 Hey ${target.displayName || "there"}! ${user.displayName || "Someone"} nudged you about *${task.title}* (${task.goal.title}). Let's keep it moving! 💪`);
  }
  return `👌 Nudge sent to ${target.displayName || targetName}!`;
}

async function handleHelp(): Promise<string> {
  return [
    "🤖 *GroupGoalAI Commands*\n",
    "• set a goal: <title> by <date> — Create a goal with AI task breakdown",
    "• list goals — Show active goals",
    "• tasks — Show your pending tasks",
    "• done: <task> — Mark a task complete",
    "• check in — Get a progress report",
    "• nudge @name — Remind someone about their tasks",
    "• help — Show this message",
  ].join("\n");
}

async function handleGeneralChat(user: any, groupId: string | null): Promise<string> {
  const goals = await prisma.goal.count({ where: { status: "active", group: { members: { some: { userId: user.id } } } } });
  if (goals === 0) return "👋 Hi! I'm GroupGoalAI. I help groups stay on track. Try saying 'set a goal: plan a trip to Cancun'!";

  const pendingTasks = await prisma.task.count({ where: { assigneeId: user.id, status: { in: ["pending", "in_progress"] } } });
  if (pendingTasks > 0) return `👋 You have ${pendingTasks} pending task${pendingTasks !== 1 ? "s" : ""}. Say "tasks" to see them, or "check in" for a full report!`;

  return "👋 Hey! How can I help? Say 'help' to see what I can do.";
}
