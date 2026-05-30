import { prisma } from "../config/database";
import { AppError } from "../middleware/error-handler";

interface CreateGroupInput {
  display_name: string;
  platform: string;
  platform_group_id: string;
  language?: string;
  creatorId: string;
}

export async function createGroup(input: CreateGroupInput) {
  const group = await prisma.group.create({
    data: {
      displayName: input.display_name,
      platform: input.platform,
      platformGroupId: input.platform_group_id,
      language: input.language || "en",
      creatorId: input.creatorId,
      memberCount: 1,
      members: {
        create: { userId: input.creatorId, role: "owner" },
      },
    },
  });

  return { id: group.id, display_name: group.displayName };
}

export async function getGroupDetail(groupId: string) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      toneProfile: true,
      goals: {
        where: { status: "active" },
        select: { id: true, title: true, status: true, progress: true, deadline: true },
      },
      members: {
        include: {
          user: { select: { id: true, displayName: true, avatarUrl: true } },
        },
      },
    },
  });

  if (!group) throw new AppError(404, "NOT_FOUND", "Group not found");

  return {
    id: group.id,
    display_name: group.displayName,
    platform: group.platform,
    language: group.language,
    tone_profile: group.toneProfile ? {
      formality: group.toneProfile.formality,
      enthusiasm: group.toneProfile.enthusiasm,
      directness: group.toneProfile.directness,
      humor: group.toneProfile.humor,
      emoji_frequency: group.toneProfile.emojiFrequency,
      slang_terms: group.toneProfile.slangTerms,
    } : null,
    goals: group.goals,
    members: group.members.map((m) => ({
      user_id: m.user.id,
      display_name: m.user.displayName,
      role: m.role,
      response_rate: m.responseRate,
    })),
    settings: group.settings,
  };
}

export async function updateGroup(groupId: string, data: Record<string, any>) {
  const updateData: any = {};
  if (data.display_name) updateData.displayName = data.display_name;
  if (data.language) updateData.language = data.language;
  if (data.settings) updateData.settings = data.settings;

  const group = await prisma.group.update({
    where: { id: groupId },
    data: updateData,
  });

  return { id: group.id, display_name: group.displayName };
}

export async function addMember(groupId: string, userId: string, role = "member") {
  const existing = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });

  if (existing) return { already_member: true };

  await prisma.groupMember.create({
    data: { groupId, userId, role },
  });

  await prisma.group.update({
    where: { id: groupId },
    data: { memberCount: { increment: 1 }, lastActiveAt: new Date() },
  });

  return { added: true };
}

export async function removeMember(groupId: string, userId: string) {
  await prisma.groupMember.delete({
    where: { groupId_userId: { groupId, userId } },
  });

  await prisma.group.update({
    where: { id: groupId },
    data: { memberCount: { decrement: 1 }, lastActiveAt: new Date() },
  });

  return { removed: true };
}
