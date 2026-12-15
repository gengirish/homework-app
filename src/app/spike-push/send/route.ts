import { after } from "next/server";
import { sendNotification, WebPushError } from "web-push";
import { z } from "zod";

import { pushServiceName, pushSubscriptionSchema, type PushSubscriptionJson } from "../push-subscription";

// Push spike only. Unauthenticated on purpose (the proxy skips /spike-push): the text is fixed and the
// endpoint must be a known push service, so the worst anyone can do is send "Test" to their own browser.

const requestSchema = z.object({
  subscription: pushSubscriptionSchema,
  badge: z.number().int().min(0).max(999).nullable(),
  delaySeconds: z.number().int().min(0).max(30),
});

type SendOutcome =
  | { ok: true; statusCode: number; service: string }
  | { ok: false; statusCode: number | null; service: string; gone: boolean; detail: string };

function vapid() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  // Apple answers BadJwtToken if the subject is a localhost URL. A mailto: works.
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) throw new Error("VAPID_* variables are not set");
  return { publicKey, privateKey, subject };
}

async function push(subscription: PushSubscriptionJson, badge: number | null): Promise<SendOutcome> {
  const service = pushServiceName(subscription.endpoint);
  const sentAt = new Date().toISOString();
  const payload = JSON.stringify({
    title: "Push spike",
    body: `Test message sent at ${sentAt}`,
    url: "/spike-push",
    badge,
    tag: "spike",
  });
  try {
    const result = await sendNotification(subscription, payload, {
      vapidDetails: vapid(),
      TTL: 60 * 60 * 24, // a day; a chat message older than that isn't worth a buzz
      urgency: "high", // wakes an Android phone in Doze; Apple honours it too
      timeout: 10_000,
    });
    return { ok: true, statusCode: result.statusCode, service };
  } catch (error) {
    if (error instanceof WebPushError) {
      // 404/410: the subscription is dead. C.1/C.3 delete the row (M12).
      const gone = error.statusCode === 404 || error.statusCode === 410;
      return { ok: false, statusCode: error.statusCode, service, gone, detail: error.body || error.message };
    }
    return { ok: false, statusCode: null, service, gone: false, detail: (error as Error).message };
  }
}

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ ok: false, detail: z.prettifyError(parsed.error) }, { status: 400 });
  }
  const { subscription, badge, delaySeconds } = parsed.data;

  if (delaySeconds === 0) {
    const outcome = await push(subscription, badge);
    return Response.json(outcome, { status: outcome.ok ? 200 : 502 });
  }

  // Lets the tester lock the phone first. after() keeps the function alive once the response is sent.
  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000));
    const outcome = await push(subscription, badge);
    console.info("[spike-push] delayed send", JSON.stringify(outcome));
  });
  return Response.json({ ok: true, scheduledInSeconds: delaySeconds }, { status: 202 });
}
