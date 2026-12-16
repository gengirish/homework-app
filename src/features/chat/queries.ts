import "server-only";

import { z } from "zod";

import {
  chatMessageRow,
  groupPersonRow,
  myGroupRow,
  type ChatMessageRow,
  type GroupPersonRow,
  type MyGroupRow,
} from "@/lib/contracts/messages";
import { createClient } from "@/lib/supabase/server";

import { PAGE_SIZE, sortGroups } from "./model";

/**
 * The first read of each page, on the server. A group that is missing and one that is not allowed look
 * the same (null), so the page calls notFound() for both and learns nothing more (MC40).
 */

/** An id from the address that isn't a uuid is the same as a group that isn't there. */
export const isId = (value: string): boolean => z.uuid().safeParse(value).success;

export async function listMyGroups(): Promise<MyGroupRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_groups");
  if (error) throw new Error("Could not read the groups");
  return sortGroups(z.array(myGroupRow).parse(data ?? []));
}

/** My group by id, from the list the database made: archived and removed ones are not in it. */
export async function getMyGroup(groupId: string): Promise<MyGroupRow | null> {
  if (!isId(groupId)) return null;
  return (await listMyGroups()).find((row) => row.group_id === groupId) ?? null;
}

export async function firstMessages(groupId: string): Promise<ChatMessageRow[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("group_messages", { p_group_id: groupId, p_limit: PAGE_SIZE });
  if (error) {
    if (error.code === "P0001" && error.message.startsWith("not_found")) return null;
    throw new Error("Could not read the messages");
  }
  return z.array(chatMessageRow).parse(data ?? []);
}

export async function listPeople(groupId: string): Promise<GroupPersonRow[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("group_people", { p_group_id: groupId });
  if (error) {
    if (error.code === "P0001" && error.message.startsWith("not_found")) return null;
    throw new Error("Could not read the members");
  }
  return z.array(groupPersonRow).parse(data ?? []);
}
