import { z } from "zod";

/**
 * The browser's PushSubscription.toJSON(), checked before our server POSTs to its endpoint.
 * Reuse in C.3: without the host allow-list, "save my subscription" lets anyone make our server
 * send requests to any URL (SSRF).
 */
const PUSH_HOSTS = {
  exact: ["fcm.googleapis.com"], // Chrome, Android, Samsung Internet
  suffix: [".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com"], // Safari/iOS, Firefox, Edge
};

export function isPushServiceUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return PUSH_HOSTS.exact.includes(host) || PUSH_HOSTS.suffix.some((suffix) => host.endsWith(suffix));
}

const base64url = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/);

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().max(2048).refine(isPushServiceUrl, "not a known push service"),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: base64url.max(200),
    auth: base64url.max(100),
  }),
});

export type PushSubscriptionJson = z.infer<typeof pushSubscriptionSchema>;

/** Which push service, for the report. */
export function pushServiceName(endpoint: string): string {
  const host = new URL(endpoint).hostname;
  if (host.endsWith("push.apple.com")) return "Apple";
  if (host === "fcm.googleapis.com") return "FCM (Google)";
  if (host.endsWith("mozilla.com")) return "Mozilla";
  if (host.endsWith("windows.com")) return "WNS (Microsoft)";
  return host;
}
