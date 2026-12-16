import "server-only";

import { after } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

import { deliver } from "./sender";

/**
 * Sends a new message's pushes after the reply to the sender has gone (design.md 9.3). Call it from the
 * send action with the id send_message or send_attachment returned. Best effort: whatever isn't sent here
 * is sent by the one-minute job.
 */
export function announce(messageId: string): void {
  after(async () => {
    try {
      await deliver(createAdminClient(), { messageId });
    } catch {
      console.error("push: sending straight after a message failed; the schedule will retry");
    }
  });
}
