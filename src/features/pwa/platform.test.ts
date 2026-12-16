import { describe, expect, it } from "vitest";

import { detectPlatform, isStandalone } from "./platform";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const IPAD_AS_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

describe("detectPlatform", () => {
  it("finds an iPhone", () => {
    expect(detectPlatform({ userAgent: IPHONE })).toBe("ios");
  });
  it("finds an iPad that says it is an iPad", () => {
    expect(detectPlatform({ userAgent: IPHONE.replace("iPhone", "iPad") })).toBe("ios");
  });
  it("finds an iPad that says it is a Mac", () => {
    expect(detectPlatform({ userAgent: IPAD_AS_MAC, platform: "MacIntel", maxTouchPoints: 5 })).toBe("ios");
  });
  it("does not take a real Mac for an iPad", () => {
    expect(detectPlatform({ userAgent: IPAD_AS_MAC, platform: "MacIntel", maxTouchPoints: 0 })).toBe("other");
  });
  it("treats Android and Windows as other", () => {
    expect(detectPlatform({ userAgent: ANDROID, platform: "Linux armv8l", maxTouchPoints: 5 })).toBe("other");
    expect(detectPlatform({ userAgent: WINDOWS, platform: "Win32", maxTouchPoints: 10 })).toBe("other");
  });
});

describe("isStandalone", () => {
  it("is true for the display-mode media query", () => {
    expect(isStandalone({ navigator: {}, matchMedia: (q) => ({ matches: q.includes("standalone") }) })).toBe(true);
  });
  it("is true for Safari's navigator.standalone", () => {
    expect(isStandalone({ navigator: { standalone: true }, matchMedia: () => ({ matches: false }) })).toBe(true);
  });
  it("is false in a browser tab, or when matchMedia is missing or throws", () => {
    expect(isStandalone({ navigator: {}, matchMedia: () => ({ matches: false }) })).toBe(false);
    expect(isStandalone({ navigator: {} })).toBe(false);
    expect(isStandalone({ navigator: {}, matchMedia: () => { throw new Error("no"); } })).toBe(false);
  });
});

describe("detectDevicePlatform", () => {
  it("tells iPhone, Android and desktop apart", async () => {
    const { detectDevicePlatform } = await import("./platform");
    expect(detectDevicePlatform({ userAgent: IPHONE })).toBe("ios");
    expect(detectDevicePlatform({ userAgent: ANDROID, maxTouchPoints: 5 })).toBe("android");
    expect(detectDevicePlatform({ userAgent: WINDOWS })).toBe("desktop");
    expect(detectDevicePlatform({ userAgent: "curl/8" })).toBe("other");
  });
});
