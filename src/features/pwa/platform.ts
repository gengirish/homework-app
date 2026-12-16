export type Platform = "ios" | "other";

type Env = { userAgent: string; platform?: string; maxTouchPoints?: number };

/**
 * iPhone and iPad, including iPadOS 13+ which reports itself as a Mac. A real Mac has no touch screen,
 * so "Macintosh with more than one touch point" is an iPad.
 */
export function detectPlatform({ userAgent, platform = "", maxTouchPoints = 0 }: Env): Platform {
  if (/iPhone|iPad|iPod/.test(userAgent)) return "ios";
  const looksLikeMac = /Macintosh|MacIntel/.test(userAgent) || platform === "MacIntel";
  if (looksLikeMac && maxTouchPoints > 1) return "ios";
  return "other";
}

/** True when the app was opened from the home screen, not from a browser tab. */
export function isStandalone(win: {
  matchMedia?: (query: string) => { matches: boolean };
  navigator: object & { standalone?: boolean };
}): boolean {
  if ((win.navigator as { standalone?: boolean }).standalone === true) return true; // Safari on iPhone and iPad
  try {
    return Boolean(win.matchMedia?.("(display-mode: standalone)").matches);
  } catch {
    return false;
  }
}

/** The copy text holds the steps in one line: "1. Open ... 2. Tap ...". Splits it into a list. */
export function splitSteps(text: string): string[] {
  return text
    .split(/\s*(?:^|\s)\d+\.\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** The platform names save_push_subscription stores (pushPlatforms in the push contract). */
export type DevicePlatform = "android" | "ios" | "desktop" | "other";

/** Which install steps and which blocked-notification steps to show. Phones only say "Android". */
export function detectDevicePlatform(env: Env): DevicePlatform {
  if (detectPlatform(env) === "ios") return "ios";
  if (/Android/.test(env.userAgent)) return "android";
  if (/Windows NT|Macintosh|X11|CrOS|Linux/.test(env.userAgent)) return "desktop";
  return "other";
}
