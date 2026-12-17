"use server";

import { requireRole } from "@/lib/auth/session";
import { sendTestPushFor } from "@/features/push/server/test-push";
import { pushSubscriptionForm, pushUnsubscribeForm, testPushForm, type TestPushOutcome } from "@/lib/contracts/push";
import type { ActionResult } from "@/lib/contracts/result";
import { errorText } from "@/lib/errors";
import { failed } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

/**
 * Save and delete this device's push subscription (C.3). Both use the person's own client, so the
 * database functions act for the verified session and for nobody else (G-fn-22, G-fn-23, R11.13).
 * The endpoint and keys are never logged or returned: they are what a push is sent to.
 */

export async function savePushSubscription(input: unknown): Promise<ActionResult> {
  await requireRole();
  const parsed = pushSubscriptionForm.safeParse(input);
  if (!parsed.success) return failed();
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: parsed.data.endpoint,
    p_p256dh: parsed.data.keys.p256dh,
    p_auth: parsed.data.keys.auth,
    p_platform: parsed.data.platform,
  });
  if (error) return failed(errorText(error));
  return { ok: true, data: undefined };
}

export async function deletePushSubscription(input: unknown): Promise<ActionResult> {
  await requireRole();
  const parsed = pushUnsubscribeForm.safeParse(input);
  if (!parsed.success) return failed();
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_push_subscription", { p_endpoint: parsed.data.endpoint });
  if (error) return failed(errorText(error));
  return { ok: true, data: undefined };
}

/**
 * "Send me a test notification" (C.7, G-fn-51). The person is the verified session's account, never a
 * value from the browser; the push goes to the one device whose endpoint was given, if it is theirs.
 * The endpoint is never logged or returned.
 */
export async function sendTestPush(input: unknown): Promise<ActionResult<{ outcome: TestPushOutcome }>> {
  const account = await requireRole();
  const parsed = testPushForm.safeParse(input);
  if (!parsed.success) return failed();
  return { ok: true, data: { outcome: await sendTestPushFor(account.id, parsed.data.endpoint) } };
}
