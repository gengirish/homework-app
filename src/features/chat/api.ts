import { z } from "zod";

import {
  chatMessageRow,
  groupPersonRow,
  markReadForm,
  myGroupRow,
  type ChatMessageRow,
  type GroupPersonRow,
  type MyGroupRow,
} from "@/lib/contracts/messages";
import { createClient } from "@/lib/supabase/client";

import { setBadge } from "@/features/push";

import { classifyFailure, type ReadFailure } from "./model";

/**
 * Reads from the browser, as the signed-in person: the database functions apply the rules, so what
 * comes back is already only names and labels (rule 2). Rows go through the contracts, which drop any
 * column they do not name. Never throws: a failure is a kind the screen can act on.
 */
export type Read<T> = { ok: true; data: T } | { ok: false; kind: ReadFailure };

const fail = (error: { code?: string; message?: string; status?: number }): Read<never> => ({
  ok: false,
  kind: classifyFailure(error, typeof navigator === "undefined" ? true : navigator.onLine),
});

async function guarded<T>(run: () => Promise<Read<T>>): Promise<Read<T>> {
  try {
    return await run();
  } catch (error) {
    return fail({ message: error instanceof Error ? error.message : "" });
  }
}

export const readMyGroups = (): Promise<Read<MyGroupRow[]>> =>
  guarded(async () => {
    const { data, error } = await createClient().rpc("my_groups");
    if (error) return fail(error);
    return { ok: true, data: z.array(myGroupRow).parse(data ?? []) };
  });

export function readMessages(args: {
  groupId: string;
  before?: string | null;
  after?: string | null;
  limit?: number;
}): Promise<Read<ChatMessageRow[]>> {
  return guarded(async () => {
    const { data, error } = await createClient().rpc("group_messages", {
      p_group_id: args.groupId,
      ...(args.before ? { p_before: args.before } : {}),
      ...(args.after ? { p_after: args.after } : {}),
      ...(args.limit ? { p_limit: args.limit } : {}),
    });
    if (error) return fail(error);
    return { ok: true, data: z.array(chatMessageRow).parse(data ?? []) };
  });
}

export const readPeople = (groupId: string): Promise<Read<GroupPersonRow[]>> =>
  guarded(async () => {
    const { data, error } = await createClient().rpc("group_people", { p_group_id: groupId });
    if (error) return fail(error);
    return { ok: true, data: z.array(groupPersonRow).parse(data ?? []) };
  });

/** Moves the read point to this message. A failure only means the badge stays a little longer. */
export function markRead(groupId: string, messageId: string): Promise<Read<undefined>> {
  return guarded(async () => {
    const input = markReadForm.safeParse({ groupId, messageId });
    if (!input.success) return { ok: false, kind: "failed" };
    const { data, error } = await createClient().rpc("mark_read", {
      p_group_id: input.data.groupId,
      p_message_id: input.data.messageId,
    });
    if (error) return fail(error);
    // mark_read returns the person's unread total across their groups: the app icon shows it (R4.9).
    if (typeof data === "number") void setBadge(data);
    return { ok: true, data: undefined };
  });
}
