import { detectPlatform, isStandalone, type Platform } from "./platform";

/** What the card should show. "hidden" is also what the server renders, so there is no hydration mismatch. */
export type InstallMode = "hidden" | "prompt" | "ios" | "manual" | "done";

export const DISMISS_KEY = "homework-app:install-dismissed";

// The browser's install event, kept until the person taps the button.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallEvent | null = null;
let installed = false;
let dismissed: boolean | null = null; // read from storage once, then kept here in case storage is blocked
let env: { platform: Platform; standalone: boolean } | null = null;
let started = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function readDismissed(storage?: Pick<Storage, "getItem">): boolean {
  try {
    return (storage ?? window.localStorage).getItem(DISMISS_KEY) === "1";
  } catch {
    return false; // storage blocked: show the card; dismissal then lasts until the page reloads
  }
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  // The event can fire before any component mounts, so listen from the moment this module loads.
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    remember();
    emit();
  });
}
start();

function remember() {
  dismissed = true;
  try {
    window.localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    /* blocked: kept in memory only */
  }
}

export function getMode(): InstallMode {
  if (typeof window === "undefined") return "hidden";
  if (installed) return "done";
  env ??= {
    platform: detectPlatform({
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      maxTouchPoints: navigator.maxTouchPoints,
    }),
    standalone: isStandalone(window),
  };
  if (env.standalone) return "hidden";
  dismissed ??= readDismissed();
  if (dismissed) return "hidden";
  if (env.platform === "ios") return "ios";
  return deferred ? "prompt" : "manual";
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getServerMode = (): InstallMode => "hidden";

export function dismiss() {
  remember();
  emit();
}

export async function install() {
  const event = deferred;
  if (!event) return;
  deferred = null; // the browser allows one use of the event
  emit();
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") {
      installed = true;
      remember();
    }
  } catch {
    /* the person closed it, or the browser refused: the manual steps stay */
  }
  emit();
}

/** For tests only. */
export function resetForTests() {
  deferred = null;
  installed = false;
  dismissed = null;
  env = null;
}
