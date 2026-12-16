import "server-only";

import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

import { buildHistoryArgs, type HistoryFilters } from "./history-filters";

export const PAGE_SIZE = 25;
export const HISTORY_PAGE = 50;

/** Embedded names can come back as one object or a one-item list, depending on how PostgREST sees the link. */
function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

// The flag queue ---------------------------------------------------------------------------------------

export type FlagRow = {
  messageId: string;
  groupId: string;
  groupName: string;
  senderName: string;
  body: string | null;
  attachmentMime: string | null;
  createdAt: string;
  reasons: string[];
  hidden: boolean;
};

/** Waiting flags, newest first. Only a display name is read from profiles, never a contact (rule 2). */
export async function listOpenFlags(): Promise<FlagRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("message_flags")
    .select(
      "message_id, reasons, messages!inner(body, created_at, group_id, sender_id, attachment_mime, hidden_at, groups(name), sender:profiles!messages_sender_id_fkey(display_name))",
    )
    .is("reviewed_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not read the flags");
  return data.flatMap((flag) => {
    const message = one(flag.messages);
    if (!message) return [];
    return [
      {
        messageId: flag.message_id,
        groupId: message.group_id,
        groupName: one(message.groups)?.name ?? "",
        senderName: one(message.sender)?.display_name ?? "",
        body: message.body,
        attachmentMime: message.attachment_mime,
        createdAt: message.created_at,
        reasons: flag.reasons,
        hidden: message.hidden_at !== null,
      },
    ];
  });
}

/** One message for the hide page, with the same fields as a queue row. Null when it is not there. */
export async function getMessageForHide(messageId: string): Promise<FlagRow | null> {
  if (!z.uuid().safeParse(messageId).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select(
      "id, body, created_at, group_id, attachment_mime, hidden_at, groups(name), sender:profiles!messages_sender_id_fkey(display_name), message_flags(reasons)",
    )
    .eq("id", messageId)
    .maybeSingle();
  if (error) throw new Error("Could not read the message");
  if (!data) return null;
  return {
    messageId: data.id,
    groupId: data.group_id,
    groupName: one(data.groups)?.name ?? "",
    senderName: one(data.sender)?.display_name ?? "",
    body: data.body,
    attachmentMime: data.attachment_mime,
    createdAt: data.created_at,
    reasons: one(data.message_flags)?.reasons ?? [],
    hidden: data.hidden_at !== null,
  };
}

// The hidden list --------------------------------------------------------------------------------------

export type HiddenRow = {
  messageId: string;
  groupId: string;
  groupName: string;
  senderName: string;
  hiddenByName: string;
  body: string | null;
  attachmentMime: string | null;
  erased: boolean;
  sentAt: string;
  hiddenAt: string;
  reason: string;
};

/** Hidden messages, newest hiding first, with the originals, for admins only. */
export async function listHidden(page: number): Promise<{ rows: HiddenRow[]; total: number }> {
  const supabase = await createClient();
  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await supabase
    .from("messages")
    .select(
      "id, body, created_at, group_id, attachment_mime, erased_at, hidden_at, hidden_reason, groups(name), sender:profiles!messages_sender_id_fkey(display_name), hider:profiles!messages_hidden_by_fkey(display_name)",
      { count: "exact" },
    )
    .not("hidden_at", "is", null)
    .order("hidden_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error("Could not read the hidden messages");
  const rows = data.map((message) => ({
    messageId: message.id,
    groupId: message.group_id,
    groupName: one(message.groups)?.name ?? "",
    senderName: one(message.sender)?.display_name ?? "",
    hiddenByName: one(message.hider)?.display_name ?? "",
    body: message.body,
    attachmentMime: message.attachment_mime,
    erased: message.erased_at !== null,
    sentAt: message.created_at,
    hiddenAt: message.hidden_at ?? message.created_at,
    reason: message.hidden_reason ?? "",
  }));
  return { rows, total: count ?? rows.length };
}

/** Counts for the two tabs. */
export async function moderationCounts(): Promise<{ open: number; hidden: number }> {
  const supabase = await createClient();
  const [open, hidden] = await Promise.all([
    supabase.from("message_flags").select("message_id", { count: "exact", head: true }).is("reviewed_at", null),
    supabase.from("messages").select("id", { count: "exact", head: true }).not("hidden_at", "is", null),
  ]);
  if (open.error || hidden.error) throw new Error("Could not count");
  return { open: open.count ?? 0, hidden: hidden.count ?? 0 };
}

// Group history ----------------------------------------------------------------------------------------

/** One row of admin_group_history. The generated types lag the migration, so the shape is written here. */
export type HistoryRow = {
  message_id: string;
  created_at: string;
  sender_id: string;
  sender_name: string;
  sender_label: string;
  sender_is_member: boolean;
  kind: "text" | "photo" | "pdf";
  body: string | null;
  attachment_mime: string | null;
  attachment_size: number | null;
  file_name: string | null;
  status: "shown" | "hidden" | "erased";
  hidden_at: string | null;
  hidden_by_name: string | null;
  hidden_reason: string | null;
  flag_reasons: string[] | null;
  flag_outcome: string | null;
};

/** Newest first, ties broken by id, the same order the function uses. */
export function newestFirst(a: HistoryRow, b: HistoryRow): number {
  const at = Date.parse(b.created_at) - Date.parse(a.created_at);
  if (at !== 0) return at;
  return a.message_id < b.message_id ? 1 : a.message_id > b.message_id ? -1 : 0;
}

/**
 * One page of history, newest first. `next` is the cursor for "Show more", or null at the end. The
 * "Photos and PDFs" tab asks for both types and merges them, since the function takes one type.
 */
export async function listHistory(
  groupId: string,
  filters: HistoryFilters,
): Promise<{ rows: HistoryRow[]; next: { at: string; id: string } | null }> {
  const supabase = await createClient();
  const types = filters.tab === "files" ? ["photo", "pdf"] : [undefined];
  const parts = await Promise.all(
    types.map((type) => supabase.rpc("admin_group_history", buildHistoryArgs(groupId, filters, HISTORY_PAGE + 1, type))),
  );
  const failed = parts.find((part) => part.error);
  if (failed) throw new Error("Could not read the history");
  const all = (parts.flatMap((part) => part.data) as unknown as HistoryRow[]).sort(newestFirst);
  const rows = all.slice(0, HISTORY_PAGE);
  const last = rows.at(-1);
  return { rows, next: all.length > HISTORY_PAGE && last ? { at: last.created_at, id: last.message_id } : null };
}

export type ChangeRow = {
  at: string;
  event_key: string;
  action: string;
  actor_name: string | null;
  person_name: string | null;
  message_id: string | null;
  reason: string | null;
};

export async function listChanges(
  groupId: string,
  before: { at: string; key: string } | null,
): Promise<{ rows: ChangeRow[]; next: { at: string; key: string } | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_group_events", {
    p_group_id: groupId,
    ...(before ? { p_before_at: before.at, p_before_key: before.key } : {}),
    p_limit: HISTORY_PAGE + 1,
  });
  if (error) throw new Error("Could not read the changes");
  const all = data as unknown as ChangeRow[];
  const rows = all.slice(0, HISTORY_PAGE);
  const last = rows.at(-1);
  return { rows, next: all.length > HISTORY_PAGE && last ? { at: last.at, key: last.event_key } : null };
}

export type MemberRow = { personId: string; name: string; label: string; role: string };
export type RemovedRow = { personId: string; name: string; removedAt: string };

/** Current members from group_people (names and labels only) and the people who were removed. */
export async function listGroupMembers(groupId: string): Promise<{ current: MemberRow[]; removed: RemovedRow[] }> {
  const supabase = await createClient();
  const [people, removed] = await Promise.all([
    supabase.rpc("group_people", { p_group_id: groupId }),
    supabase
      .from("group_members")
      .select("person_id, removed_at, person:profiles!group_members_person_id_fkey(display_name)")
      .eq("group_id", groupId)
      .not("removed_at", "is", null)
      .order("removed_at", { ascending: false }),
  ]);
  if (people.error || removed.error) throw new Error("Could not read the members");
  const current = people.data.map((person) => ({
    personId: person.person_id,
    name: person.display_name,
    label: person.label,
    role: person.role,
  }));
  const liveIds = new Set(current.map((person) => person.personId));
  const gone = new Map<string, RemovedRow>();
  for (const row of removed.data) {
    // Someone removed and added again is a member now, not a removed one.
    if (row.removed_at && !liveIds.has(row.person_id) && !gone.has(row.person_id))
      gone.set(row.person_id, { personId: row.person_id, name: one(row.person)?.display_name ?? "", removedAt: row.removed_at });
  }
  return { current, removed: [...gone.values()] };
}

/** Everyone who has been in the group, current and removed, for the Sender filter. */
export async function listSenders(groupId: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("group_members")
    .select("person_id, person:profiles!group_members_person_id_fkey(display_name)")
    .eq("group_id", groupId);
  if (error) throw new Error("Could not read the members");
  const seen = new Map<string, string>();
  for (const row of data) seen.set(row.person_id, one(row.person)?.display_name ?? "");
  return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}
