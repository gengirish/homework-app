import "server-only";

import type { TestPushOutcome } from "@/lib/contracts/push";
import { t } from "@/lib/copy";
import { createAdminClient } from "@/lib/supabase/admin";

import { sendTest } from "./sender";

/**
 * "Send me a test notification" (C.7) for the push actions, which may not hold the secret key themselves
 * (design.md 1.2). `userId` must be the verified session's account id, never a value from the browser.
 * Sends the fixed words push.test.* to that one device, if it is the person's own (G-fn-51).
 */
export async function sendTestPushFor(userId: string, endpoint: string): Promise<TestPushOutcome> {
  try {
    return await sendTest(createAdminClient(), userId, endpoint, { title: t("push.test.title"), body: t("push.test.body") });
  } catch {
    console.error("push: a test notification failed");
    return "failed";
  }
}
