import { detectDevicePlatform, isStandalone, type DevicePlatform } from "@/features/pwa/platform";

import { deletePushSubscription, savePushSubscription } from "./actions";

/**
 * Browser side of push (C.3, design.md 9 and 14). Runs only in the browser, and only from a tap, a page
 * load that re-checks, or sign-out. Nothing here is stored or logged: the endpoint and keys go to the
 * server action and nowhere else.
 */

/** Why this device cannot get pushes, or "ok". `needs_home` is an iPhone in Safari (R11.11). */
export type Support = "ok" | "unsupported" | "needs_home" | "ios_old" | "unavailable";
export type DeviceState = Support | "blocked" | "off" | "on";
export type TurnOnResult = "on" | "blocked" | "dismissed" | "failed" | "offline" | Exclude<Support, "ok">;

export type PushEnv = {
  platform: DevicePlatform;
  standalone: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  /** The VAPID public key; empty when this build has none. */
  vapidKey: string;
};

/** What this browser can do right now. Reads globals, so call it only in the browser. */
export function readEnv(): PushEnv {
  const nav = navigator;
  return {
    platform: detectDevicePlatform({
      userAgent: nav.userAgent,
      platform: nav.platform,
      maxTouchPoints: nav.maxTouchPoints,
    }),
    standalone: isStandalone(window),
    hasServiceWorker: "serviceWorker" in nav,
    hasPushManager: "PushManager" in window,
    hasNotification: "Notification" in window,
    // Next puts this value into the browser build; it may be unset on a local machine.
    vapidKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
  };
}

export function supportFor(env: PushEnv): Support {
  const apiThere = env.hasServiceWorker && env.hasPushManager && env.hasNotification;
  if (env.platform === "ios") {
    // iOS gives pushes only to a home-screen app, and only from 16.4, which is when PushManager appeared there.
    if (!env.standalone) return "needs_home";
    if (!apiThere) return "ios_old";
  }
  if (!apiThere) return "unsupported";
  if (!env.vapidKey) return "unavailable";
  return "ok";
}

/** The server's key arrives as base64url text; pushManager.subscribe wants bytes. */
export function keyToBytes(key: string): Uint8Array<ArrayBuffer> {
  const padded = (key + "=".repeat((4 - (key.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Where the worker is not registered (development), `ready` never resolves, so give up after a while. */
async function registration(): Promise<ServiceWorkerRegistration | null> {
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000));
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

/** What the page should show for this device, without asking for anything. */
export async function readDeviceState(env: PushEnv = readEnv()): Promise<DeviceState> {
  const support = supportFor(env);
  if (support !== "ok") return support;
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted") return "off";
  try {
    const reg = await registration();
    return reg && (await reg.pushManager.getSubscription()) ? "on" : "off";
  } catch {
    return "off";
  }
}

/** This device's own subscription endpoint, or null when it has none. Only for the test button; never stored or logged. */
export async function currentEndpoint(): Promise<string | null> {
  try {
    if (!("serviceWorker" in navigator)) return null;
    const reg = await registration();
    return (await reg?.pushManager.getSubscription())?.endpoint ?? null;
  } catch {
    return null;
  }
}

function toForm(sub: PushSubscription, platform: DevicePlatform) {
  const json = sub.toJSON();
  return { endpoint: sub.endpoint, keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" }, platform };
}

/**
 * Called from a tap on "Allow notifications", and only from there (R11.1). The permission question
 * comes first, so that it still follows the tap closely enough for the browser.
 */
export async function turnOnNotifications(env: PushEnv = readEnv()): Promise<TurnOnResult> {
  const support = supportFor(env);
  if (support !== "ok") return support;
  if (navigator.onLine === false) return "offline";
  try {
    const permission = await Notification.requestPermission();
    if (permission === "denied") return "blocked";
    if (permission !== "granted") return "dismissed";
    const reg = await registration();
    if (!reg) return "failed";
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(env.vapidKey) }));
    const saved = await savePushSubscription(toForm(sub, env.platform));
    return saved.ok ? "on" : "failed";
  } catch {
    return "failed";
  }
}

/**
 * Saves this device's subscription again, so a changed one (or one that moved to a new person on a
 * shared phone, MC34) is always the signed-in person's. It never asks for permission: when permission
 * is already given and the push service dropped the subscription, `again` subscribes quietly.
 */
export async function resyncSubscription({ again = false }: { again?: boolean } = {}, env: PushEnv = readEnv()) {
  try {
    if (supportFor(env) !== "ok" || Notification.permission !== "granted") return;
    const reg = await registration();
    if (!reg) return;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && again) {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(env.vapidKey) });
    }
    if (sub) await savePushSubscription(toForm(sub, env.platform));
  } catch {
    /* The next page load tries again. */
  }
}

/**
 * Sign-out and "turn off" (R1.9, R11.14): close the previews already shown, delete the server's row for
 * this device, then stop the browser's subscription, then clear the icon badge. Each step is tried even if the one before failed,
 * and it never throws, so signing out is never blocked. A row left behind gets a 404 or 410 from the
 * push service and is removed then.
 */
export async function forgetThisDevice(): Promise<void> {
  let sub: PushSubscription | null = null;
  let reg: ServiceWorkerRegistration | undefined;
  try {
    if ("serviceWorker" in navigator) reg = await navigator.serviceWorker.getRegistration();
    if (reg && "PushManager" in window) sub = (await reg.pushManager.getSubscription()) ?? null;
  } catch {
    sub = null;
  }
  // Previews already in the tray hold group names and first lines: the next person must not read them.
  try {
    for (const shown of (await reg?.getNotifications?.()) ?? []) shown.close();
  } catch {
    /* keep going */
  }
  if (sub) {
    try {
      await deletePushSubscription({ endpoint: sub.endpoint });
    } catch {
      /* keep going */
    }
    try {
      await sub.unsubscribe();
    } catch {
      /* keep going */
    }
  }
  await setBadge(0);
}

/** Sets the app icon badge to the unread total, or clears it at zero (R4.9, R11.10). C.2 calls this after mark_read. */
export async function setBadge(unread: number): Promise<void> {
  try {
    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (unread > 0 && nav.setAppBadge) await nav.setAppBadge(Math.floor(unread));
    else if (unread <= 0 && nav.clearAppBadge) await nav.clearAppBadge();
  } catch {
    /* Not every browser draws a badge. */
  }
}
