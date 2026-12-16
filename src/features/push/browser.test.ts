import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const save = vi.fn();
const del = vi.fn();
vi.mock("./actions", () => ({ savePushSubscription: (x: unknown) => save(x), deletePushSubscription: (x: unknown) => del(x) }));

const { forgetThisDevice, keyToBytes, readDeviceState, resyncSubscription, setBadge, supportFor, turnOnNotifications } =
  await import("./browser");
type Env = Parameters<typeof supportFor>[0];

const VAPID = "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM";
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";
const ok: Env = {
  platform: "android",
  standalone: false,
  hasServiceWorker: true,
  hasPushManager: true,
  hasNotification: true,
  vapidKey: VAPID,
};

function fakeSub() {
  const calls: string[] = [];
  const sub = {
    endpoint: ENDPOINT,
    toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: "pk", auth: "ak" } }),
    unsubscribe: vi.fn(async () => {
      calls.push("unsubscribe");
      return true;
    }),
  };
  return { sub, calls };
}

let existing: ReturnType<typeof fakeSub>["sub"] | null;
const subscribe = vi.fn();
const requestPermission = vi.fn();
let registration: {
  pushManager: { getSubscription: () => Promise<unknown>; subscribe: typeof subscribe };
  getNotifications?: () => Promise<{ close: () => void }[]>;
};

beforeEach(() => {
  vi.clearAllMocks();
  existing = null;
  save.mockResolvedValue({ ok: true, data: undefined });
  del.mockResolvedValue({ ok: true, data: undefined });
  subscribe.mockImplementation(async () => fakeSub().sub);
  registration = { pushManager: { getSubscription: async () => existing, subscribe } };
  vi.stubGlobal("Notification", Object.assign(vi.fn(), { permission: "default", requestPermission }));
  vi.stubGlobal("PushManager", class {});
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { ready: Promise.resolve(registration), getRegistration: async () => registration },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
  Reflect.deleteProperty(navigator, "setAppBadge");
  Reflect.deleteProperty(navigator, "clearAppBadge");
});

describe("supportFor", () => {
  it("is ok on Android Chrome and on desktop", () => {
    expect(supportFor(ok)).toBe("ok");
    expect(supportFor({ ...ok, platform: "desktop" })).toBe("ok");
  });
  it("says an iPhone in Safari needs the home screen first (R11.11)", () => {
    expect(supportFor({ ...ok, platform: "ios", standalone: false })).toBe("needs_home");
    expect(supportFor({ ...ok, platform: "ios", standalone: false, hasPushManager: false })).toBe("needs_home");
  });
  it("says an old iPhone app cannot get them", () => {
    expect(supportFor({ ...ok, platform: "ios", standalone: true, hasPushManager: false })).toBe("ios_old");
  });
  it("is ok on an iPhone home-screen app", () => {
    expect(supportFor({ ...ok, platform: "ios", standalone: true })).toBe("ok");
  });
  it("is unsupported without the browser parts, and unavailable without a key", () => {
    expect(supportFor({ ...ok, hasNotification: false })).toBe("unsupported");
    expect(supportFor({ ...ok, hasServiceWorker: false })).toBe("unsupported");
    expect(supportFor({ ...ok, vapidKey: "" })).toBe("unavailable");
  });
});

describe("keyToBytes", () => {
  it("turns the 65-byte public key from base64url into bytes", () => {
    const bytes = keyToBytes(VAPID);
    expect(bytes.length).toBe(65);
    expect(bytes[0]).toBe(4);
  });
});

describe("reading the state never asks for anything", () => {
  it("is off when permission is not given, without asking", async () => {
    expect(await readDeviceState(ok)).toBe("off");
    expect(requestPermission).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
  });
  it("is blocked when the person said no", async () => {
    (Notification as unknown as { permission: string }).permission = "denied";
    expect(await readDeviceState(ok)).toBe("blocked");
  });
  it("is on when granted and subscribed, off when granted and not", async () => {
    (Notification as unknown as { permission: string }).permission = "granted";
    expect(await readDeviceState(ok)).toBe("off");
    existing = fakeSub().sub;
    expect(await readDeviceState(ok)).toBe("on");
    expect(requestPermission).not.toHaveBeenCalled();
  });
  it("passes unsupported states straight through", async () => {
    expect(await readDeviceState({ ...ok, vapidKey: "" })).toBe("unavailable");
  });
});

describe("turnOnNotifications (only ever called from a tap)", () => {
  it("asks, subscribes with userVisibleOnly and the server key, saves, and says on", async () => {
    requestPermission.mockResolvedValue("granted");
    expect(await turnOnNotifications(ok)).toBe("on");
    expect(requestPermission).toHaveBeenCalledTimes(1);
    const arg = subscribe.mock.calls[0][0];
    expect(arg.userVisibleOnly).toBe(true);
    expect(arg.applicationServerKey.length).toBe(65);
    expect(save).toHaveBeenCalledWith({ endpoint: ENDPOINT, keys: { p256dh: "pk", auth: "ak" }, platform: "android" });
  });
  it("reuses a subscription the browser already has", async () => {
    requestPermission.mockResolvedValue("granted");
    existing = fakeSub().sub;
    expect(await turnOnNotifications(ok)).toBe("on");
    expect(subscribe).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("says blocked when refused, and dismissed when the question was closed; saves nothing", async () => {
    requestPermission.mockResolvedValueOnce("denied");
    expect(await turnOnNotifications(ok)).toBe("blocked");
    requestPermission.mockResolvedValueOnce("default");
    expect(await turnOnNotifications(ok)).toBe("dismissed");
    expect(subscribe).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
  it("says failed when subscribing throws or the server refuses the save", async () => {
    requestPermission.mockResolvedValue("granted");
    subscribe.mockRejectedValueOnce(new Error("push service unreachable"));
    expect(await turnOnNotifications(ok)).toBe("failed");
    save.mockResolvedValueOnce({ ok: false, message: "x" });
    expect(await turnOnNotifications(ok)).toBe("failed");
  });
  it("says offline without asking when the phone has no connection", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    expect(await turnOnNotifications(ok)).toBe("offline");
    expect(requestPermission).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
  it("does not ask where pushes are not possible", async () => {
    expect(await turnOnNotifications({ ...ok, platform: "ios" })).toBe("needs_home");
    expect(await turnOnNotifications({ ...ok, vapidKey: "" })).toBe("unavailable");
    expect(requestPermission).not.toHaveBeenCalled();
  });
});

describe("resyncSubscription", () => {
  beforeEach(() => void ((Notification as unknown as { permission: string }).permission = "granted"));
  it("saves the current subscription again, never asking", async () => {
    existing = fakeSub().sub;
    await resyncSubscription({}, ok);
    expect(save).toHaveBeenCalledTimes(1);
    expect(requestPermission).not.toHaveBeenCalled();
  });
  it("does nothing without a subscription, unless the push service changed it", async () => {
    await resyncSubscription({}, ok);
    expect(save).not.toHaveBeenCalled();
    await resyncSubscription({ again: true }, ok);
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("does nothing when permission is not granted, and never throws", async () => {
    (Notification as unknown as { permission: string }).permission = "default";
    existing = fakeSub().sub;
    await resyncSubscription({ again: true }, ok);
    expect(save).not.toHaveBeenCalled();
    (Notification as unknown as { permission: string }).permission = "granted";
    save.mockRejectedValue(new Error("offline"));
    await expect(resyncSubscription({}, ok)).resolves.toBeUndefined();
  });
});

describe("forgetThisDevice", () => {
  it("deletes on the server, then unsubscribes, then clears the badge, in that order", async () => {
    const { sub, calls } = fakeSub();
    existing = sub;
    del.mockImplementation(async () => void calls.push("delete"));
    const clear = vi.fn(async () => void calls.push("clearBadge"));
    Object.defineProperty(navigator, "clearAppBadge", { configurable: true, value: clear });
    await forgetThisDevice();
    expect(calls).toEqual(["delete", "unsubscribe", "clearBadge"]);
    expect(del).toHaveBeenCalledWith({ endpoint: ENDPOINT });
  });
  it("still unsubscribes and clears the badge when the delete fails, and never throws", async () => {
    const { sub, calls } = fakeSub();
    existing = sub;
    del.mockRejectedValue(new Error("session already gone"));
    const clear = vi.fn(async () => void calls.push("clearBadge"));
    Object.defineProperty(navigator, "clearAppBadge", { configurable: true, value: clear });
    await expect(forgetThisDevice()).resolves.toBeUndefined();
    expect(calls).toEqual(["unsubscribe", "clearBadge"]);
  });
  it("closes the previews already shown, so the next person can't read them (rule 1, R1.9)", async () => {
    const { sub } = fakeSub();
    existing = sub;
    const shown = [{ close: vi.fn() }, { close: vi.fn() }];
    registration.getNotifications = async () => shown;
    await forgetThisDevice();
    for (const n of shown) expect(n.close).toHaveBeenCalled();
  });
  it("clears the badge even when this device has no subscription", async () => {
    const clear = vi.fn(async () => {});
    Object.defineProperty(navigator, "clearAppBadge", { configurable: true, value: clear });
    await forgetThisDevice();
    expect(del).not.toHaveBeenCalled();
    expect(clear).toHaveBeenCalled();
  });
});

describe("setBadge", () => {
  it("sets the count, and clears at zero", async () => {
    const set = vi.fn(async () => {});
    const clear = vi.fn(async () => {});
    Object.defineProperty(navigator, "setAppBadge", { configurable: true, value: set });
    Object.defineProperty(navigator, "clearAppBadge", { configurable: true, value: clear });
    await setBadge(4);
    expect(set).toHaveBeenCalledWith(4);
    await setBadge(0);
    expect(clear).toHaveBeenCalledTimes(1);
  });
  it("does nothing, quietly, where badges do not exist or fail", async () => {
    await expect(setBadge(2)).resolves.toBeUndefined();
    Object.defineProperty(navigator, "setAppBadge", { configurable: true, value: async () => Promise.reject(new Error("x")) });
    await expect(setBadge(2)).resolves.toBeUndefined();
  });
});
