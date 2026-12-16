"use server";

import { requireRole } from "@/lib/auth/session";
import { sendMessageForm } from "@/lib/contracts/messages";
import type { ActionResult } from "@/lib/contracts/result";
import { errorText } from "@/lib/errors";
import { failed } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

import { announce } from "@/features/push/server/announce";

/**
 * Sends a text message. The person is the verified session's; the database checks the group, the
 * rate and the length again (rule 1). The same clientId stores the message once however often the
 * browser retries (MC52). Photos and PDFs go through sendAttachment in features/files.
 */
export async function sendMessage(input: {
  groupId: string;
  clientId: string;
  body: string;
}): Promise<ActionResult<{ id: string; created_at: string }>> {
  await requireRole("teacher", "student", "parent");
  const parsed = sendMessageForm.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return issue?.path[0] === "body" ? failed(issue.message) : failed();
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("send_message", {
      p_group_id: parsed.data.groupId,
      p_client_id: parsed.data.clientId,
      p_body: parsed.data.body,
    })
    .maybeSingle();
  if (error) return failed(errorText(error));
  if (!data) return failed();

  // Only after the message is stored: a push for a message that failed would be a lie.
  announce(data.id);
  return { ok: true, data: { id: data.id, created_at: data.created_at } };
}
