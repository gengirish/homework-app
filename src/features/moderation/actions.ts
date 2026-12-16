"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/lib/auth/session";
import { hideMessageForm, reviewFlagForm } from "@/lib/contracts/messages";
import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { errorText } from "@/lib/errors";
import { failed, parseForm, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

import { OTHER_REASON, reasonText } from "./reasons";

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

/**
 * Hides one message for good (rule 6, C13): there is no un-hide. The reason comes from the copy's
 * choices, or from the words typed for "Other". The database function checks the admin, keeps the
 * original in audit_log and tells the open chats.
 */
export async function hideMessage(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const choice = text(form, "reasonChoice");
  const other = text(form, "reasonOther");
  const parsed = hideMessageForm.safeParse({ messageId: text(form, "messageId"), reason: reasonText(choice, other) });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0] === "reason" ? (choice === OTHER_REASON ? "reasonOther" : "reasonChoice") : "form";
    return { ok: false, message: issue?.message ?? t("flags.hide.err"), fields: { [field]: issue?.message ?? t("flags.hide.err") } };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("hide_message", {
    p_message_id: parsed.data.messageId,
    p_reason: parsed.data.reason,
  });
  if (error) return failed(errorText(error, { not_found: "flags.hide.err" }));

  revalidatePath("/admin/moderation");
  redirect("/admin/moderation?done=hidden");
}

/** "This is fine": the flag is cleared and the message stays as it is. */
export async function reviewFlag(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const parsed = parseForm(reviewFlagForm, form);
  if (!parsed.ok) return failed(t("flags.detail.err"));

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_flag", { p_message_id: parsed.data.messageId });
  if (error) return failed(errorText(error, { not_found: "flags.detail.err" }));

  revalidatePath("/admin/moderation");
  redirect("/admin/moderation?done=reviewed");
}
