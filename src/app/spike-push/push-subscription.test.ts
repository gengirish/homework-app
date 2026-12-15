import { describe, expect, it } from "vitest";

import { isPushServiceUrl, pushSubscriptionSchema } from "./push-subscription";

describe("isPushServiceUrl", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://web.push.apple.com/QGx3",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ])("accepts %s", (url) => expect(isPushServiceUrl(url)).toBe(true));

  it.each([
    "http://fcm.googleapis.com/fcm/send/abc", // not https
    "https://fcm.googleapis.com:8443/x", // odd port
    "https://evil.example.com/fcm.googleapis.com",
    "https://fcm.googleapis.com.example.com/x",
    "https://notpush.apple.com.example.com/x",
    "https://user:pw@fcm.googleapis.com/x",
    "https://169.254.169.254/latest/meta-data",
    "https://localhost/x",
    "not a url",
  ])("refuses %s", (url) => expect(isPushServiceUrl(url)).toBe(false));
});

describe("pushSubscriptionSchema", () => {
  it("accepts a browser subscription", () => {
    const sub = {
      endpoint: "https://web.push.apple.com/QGx3",
      expirationTime: null,
      keys: { p256dh: "BL7ELU24fJTAlH5Kyl8N6BDCac8u8li_U5PIwG963MO", auth: "juarI8x__VnHvsOgfeAPHg" },
    };
    expect(pushSubscriptionSchema.safeParse(sub).success).toBe(true);
  });

  it("refuses keys that aren't base64url", () => {
    const sub = { endpoint: "https://web.push.apple.com/QGx3", keys: { p256dh: "a b", auth: "<x>" } };
    expect(pushSubscriptionSchema.safeParse(sub).success).toBe(false);
  });
});
