import { z } from "zod";

import type { ChatMessageRow, MyGroupRow } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";

/**
 * Pure helpers for the chat screens: no network, no React. The reads are in api.ts, the screens in
 * components/. Everything here is tested without a browser.
 */

/** Rows one read of group_messages gives (the database caps it at 100). */
export const PAGE_SIZE = 30;

// Unread badge ---------------------------------------------------------------------------------------

/** my_groups counts up to 100, so anything above 99 shows as "99+" (R4.2). */
export function unreadLabel(count: number): string {
  return count > 99 ? "99+" : String(count);
}

/** The words a screen reader says for the badge. */
export function unreadText(count: number): string {
  return count > 99 ? t("groups.unread_badge_many") : t("groups.unread_badge", { count });
}

// Group list -----------------------------------------------------------------------------------------

/** Newest activity first; groups with no messages after those with some, then by name. */
export function sortGroups(rows: MyGroupRow[]): MyGroupRow[] {
  return [...rows].sort((a, b) => {
    const left = a.last_message_at ? Date.parse(a.last_message_at) : -Infinity;
    const right = b.last_message_at ? Date.parse(b.last_message_at) : -Infinity;
    if (left !== right) return right > left ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
}

/**
 * "Sender: first line", "You: ..." for the viewer's own last message. The list does not say who wrote
 * the last message, so "you" is a match on the display name (the one person's name is the same in every group).
 */
export function previewLine(row: MyGroupRow, myName: string): string {
  if (!row.last_message_id || !row.last_preview) return t("groups.last_message.none");
  const sender = row.last_sender_name;
  if (!sender) return row.last_preview;
  return sender === myName
    ? t("groups.last_message.you", { first_line: row.last_preview })
    : t("groups.last_message.sender", { sender, first_line: row.last_preview });
}

export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0]?.toUpperCase() ?? "");
  return letters.join("") || "?";
}

export function totalUnread(rows: MyGroupRow[]): number {
  return rows.reduce((sum, row) => sum + row.unread_count, 0);
}

// Messages -------------------------------------------------------------------------------------------

function order(a: ChatMessageRow, b: ChatMessageRow): number {
  const left = Date.parse(a.created_at);
  const right = Date.parse(b.created_at);
  if (left !== right) return left - right;
  // The same millisecond: the database's own text, then the id, as group_messages orders them.
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** What a hidden message keeps: its sender and time. Its text and file are gone (rule 6). */
export function asHidden(message: ChatMessageRow): ChatMessageRow {
  return { ...message, is_hidden: true, body: null, attachment_mime: null, attachment_size: null };
}

/**
 * Puts new rows into the list without doubling any, oldest first. A row that arrives again replaces
 * the old one, except that a hidden message stays hidden: nothing un-hides one.
 */
export function mergeMessages(current: ChatMessageRow[], incoming: ChatMessageRow[]): ChatMessageRow[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) {
    const old = byId.get(message.id);
    byId.set(message.id, old?.is_hidden ? old : message);
  }
  return [...byId.values()].sort(order);
}

/** message_hidden: drop that message's text and file at once. Unknown ids change nothing. */
export function hideInList(messages: ChatMessageRow[], messageId: string): ChatMessageRow[] {
  return messages.map((message) => (message.id === messageId && !message.is_hidden ? asHidden(message) : message));
}

/** The time to give group_messages as p_after: the newest message held. */
export function newestAt(messages: ChatMessageRow[]): string | null {
  return messages.at(-1)?.created_at ?? null;
}

// Realtime -------------------------------------------------------------------------------------------

/** A broadcast carries one message id and nothing else (design.md 8, G-rt-08). Anything else is ignored. */
const hint = z.object({ message_id: z.string().min(1) });

export function hintId(payload: unknown): string | null {
  const wrapped = z.object({ payload: z.unknown() }).safeParse(payload);
  const parsed = hint.safeParse(wrapped.success && wrapped.data.payload !== undefined ? wrapped.data.payload : payload);
  return parsed.success ? parsed.data.message_id : null;
}

// Failures -------------------------------------------------------------------------------------------

export type ReadFailure = "not_found" | "session" | "offline" | "failed";

type DatabaseError = { code?: string; message?: string; status?: number };

/**
 * Tells apart what a failed read means. `not_found` is a group that was removed, archived or paused
 * (rule 8): the screen leaves. `session` is a token that no longer works. Never show the message itself.
 */
export function classifyFailure(error: DatabaseError, online = true): ReadFailure {
  if (error.code === "P0001" && (error.message ?? "").split(":")[0].trim() === "not_found") return "not_found";
  if (error.status === 401 || error.code === "PGRST301" || /jwt/i.test(error.message ?? "")) return "session";
  if (!online || /failed to fetch|networkerror|load failed|network request/i.test(error.message ?? "")) return "offline";
  return "failed";
}

// Sending --------------------------------------------------------------------------------------------

/**
 * One id for one message, made the first time it is asked for and kept until the send works, so that
 * pressing Send again after a poor connection never stores the message twice (MC52).
 */
export function clientIdKeeper(make: () => string = () => crypto.randomUUID()) {
  let current: string | null = null;
  return {
    get: () => (current ??= make()),
    reset: () => {
      current = null;
    },
  };
}

export function sizeMb(bytes: number): string {
  return (bytes / 1048576).toFixed(1);
}
