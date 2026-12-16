import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ChatView } from "@/features/chat/components/chat-view";
import { firstMessages, getMyGroup, listPeople } from "@/features/chat/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: t("chat.header.info") };

export default async function GroupChatPage({ params }: PageProps<"/chat/[groupId]">) {
  await requireRole("teacher", "student", "parent");
  const { groupId } = await params;
  // A group that doesn't exist, or one this person can't read, is the same page (MC40, rule 8).
  const group = await getMyGroup(groupId);
  if (!group) notFound();
  const [messages, people] = await Promise.all([firstMessages(group.group_id), listPeople(group.group_id)]);
  if (!messages || !people) notFound();
  return (
    <ChatView
      group={{
        id: group.group_id,
        name: group.name,
        subject: group.subject_name,
        className: group.class_name,
        members: people.length,
      }}
      initial={messages}
    />
  );
}
