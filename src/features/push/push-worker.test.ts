import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { pushPayload } from "@/lib/contracts/push";

const ORIGIN = "https://classchat.example.com";
const SOURCE = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
const GROUP = "00000000-0000-4000-8000-0000000000c1";

type Handler = (event: Record<string, unknown>) => void;
type Win = { url: string; focus: ReturnType<typeof vi.fn>; navigate?: ReturnType<typeof vi.fn>; postMessage: ReturnType<typeof vi.fn> };

function win(url: string, extra: Partial<Win> = {}): Win {
  return { url, focus: vi.fn(async () => {}), navigate: vi.fn(async () => {}), postMessage: vi.fn(), ...extra };
}

function load(opts: { windows?: Win[]; badge?: boolean } = {}) {
  const handlers: Record<string, Handler> = {};
  const showNotification = vi.fn(async () => {});
  const setAppBadge = vi.fn(async () => {});
  const clearAppBadge = vi.fn(async () => {});
  const openWindow = vi.fn(async () => {});
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, h: Handler) => void (handlers[type] = h),
    registration: { showNotification },
    navigator: opts.badge === false ? {} : { setAppBadge, clearAppBadge },
    clients: { matchAll: vi.fn(async () => opts.windows ?? []), openWindow, claim: vi.fn(), },
  };
  vm.runInNewContext(SOURCE, { self, URL, Error, Boolean, Promise, JSON, Number, RegExp, String });
  return { handlers, showNotification, setAppBadge, clearAppBadge, openWindow, self };
}

async function push(w: ReturnType<typeof load>, data: unknown, raw = false) {
  let done: Promise<unknown> = Promise.resolve();
  w.handlers.push({
    data: {
      json: () => (raw ? JSON.parse(data as string) : data),
    },
    waitUntil: (p: Promise<unknown>) => void (done = p),
  });
  await done;
}

async function click(w: ReturnType<typeof load>, data: unknown) {
  const close = vi.fn();
  let done: Promise<unknown> = Promise.resolve();
  w.handlers.notificationclick({ notification: { close, data }, waitUntil: (p: Promise<unknown>) => void (done = p) });
  await done;
  return close;
}

const payload = { title: "Maths 9A", body: "Anita (Teacher): Bring your books", groupId: GROUP, unread: 3 };

describe("push", () => {
  let w: ReturnType<typeof load>;
  beforeEach(() => void (w = load()));

  it("shows the title and body exactly as sent, with the group id and nothing else in data", async () => {
    await push(w, payload);
    expect(w.showNotification).toHaveBeenCalledTimes(1);
    const [title, options] = w.showNotification.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(title).toBe(payload.title);
    expect(options.body).toBe(payload.body);
    expect(options.data).toEqual({ groupId: GROUP });
    expect(options.tag).toBe(`group-${GROUP}`);
    expect(options.renotify).toBe(true);
  });

  it("without a group id: still shows something, with no tag and no renotify (which needs a tag)", async () => {
    await push(w, { title: "x", body: "y" });
    const [, options] = w.showNotification.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(options.tag).toBeUndefined();
    expect(options.renotify).toBeUndefined();
  });

  it("accepts what the sender's contract produces", async () => {
    await push(w, pushPayload.parse(payload));
    expect(w.showNotification).toHaveBeenCalledTimes(1);
  });

  it("sets the icon badge to the unread count, and clears it at zero", async () => {
    await push(w, payload);
    expect(w.setAppBadge).toHaveBeenCalledWith(3);
    await push(w, { ...payload, unread: 0 });
    expect(w.clearAppBadge).toHaveBeenCalledTimes(1);
  });

  it("still shows the notification where badges are not supported", async () => {
    const plain = load({ badge: false });
    await push(plain, payload);
    expect(plain.showNotification).toHaveBeenCalledTimes(1);
  });

  it("still shows the notification when setting the badge fails", async () => {
    w.setAppBadge.mockRejectedValueOnce(new Error("no"));
    await expect(push(w, payload)).resolves.toBeUndefined();
    expect(w.showNotification).toHaveBeenCalledTimes(1);
  });

  it("shows something for a payload that is not JSON, without a tag or data, and leaves the badge alone", async () => {
    let done: Promise<unknown> = Promise.resolve();
    w.handlers.push({
      data: {
        json: () => {
          throw new SyntaxError("bad");
        },
      },
      waitUntil: (p: Promise<unknown>) => void (done = p),
    });
    await done;
    const [title, options] = w.showNotification.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(title).toBe("ClassChat");
    expect(options.body).toBe("");
    expect(options.tag).toBeUndefined();
    expect(options.data).toBeUndefined();
    expect(w.setAppBadge).not.toHaveBeenCalled();
    expect(w.clearAppBadge).not.toHaveBeenCalled();
  });

  it("shows something when the push has no data at all", async () => {
    let done: Promise<unknown> = Promise.resolve();
    w.handlers.push({ data: null, waitUntil: (p: Promise<unknown>) => void (done = p) });
    await done;
    expect(w.showNotification).toHaveBeenCalledTimes(1);
  });

  it.each([["a string", "hello"], ["null", null], ["an array of junk", [1, 2]]])("survives %s", async (_n, value) => {
    await push(w, value);
    expect(w.showNotification).toHaveBeenCalledTimes(1);
  });

  it("drops a group id that is not a UUID, so it can never become a path", async () => {
    await push(w, { ...payload, groupId: "../admin" });
    const options = (w.showNotification.mock.calls[0] as unknown as [string, Record<string, unknown>])[1];
    expect(options.data).toBeUndefined();
    expect(options.tag).toBeUndefined();
  });

  it("ignores a badge count that is not a whole number of zero or more", async () => {
    await push(w, { ...payload, unread: -2 });
    await push(w, { ...payload, unread: "7" });
    await push(w, { ...payload, unread: 1.5 });
    expect(w.setAppBadge).not.toHaveBeenCalled();
    expect(w.clearAppBadge).not.toHaveBeenCalled();
  });

  it("adds no text of its own to the notification when the payload is good", async () => {
    await push(w, payload);
    const [title, options] = w.showNotification.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(JSON.stringify([title, options])).not.toMatch(/@|\+\d|https?:/);
  });
});

describe("notificationclick", () => {
  it("closes the notification and opens the group when no window is open", async () => {
    const w = load();
    const close = await click(w, { groupId: GROUP });
    expect(close).toHaveBeenCalled();
    expect(w.openWindow).toHaveBeenCalledWith(`/chat/${GROUP}`);
  });

  it("focuses an open window of the app and moves it to the group", async () => {
    const open = win(`${ORIGIN}/chat`);
    const w = load({ windows: [win("https://other.example.com/x"), open] });
    await click(w, { groupId: GROUP });
    expect(open.focus).toHaveBeenCalled();
    expect(open.navigate).toHaveBeenCalledWith(`/chat/${GROUP}`);
    expect(w.openWindow).not.toHaveBeenCalled();
  });

  it("opens a new window when the open one cannot be navigated", async () => {
    const open = win(`${ORIGIN}/chat`, { navigate: vi.fn(async () => Promise.reject(new Error("no"))) });
    const w = load({ windows: [open] });
    await click(w, { groupId: GROUP });
    expect(w.openWindow).toHaveBeenCalledWith(`/chat/${GROUP}`);
  });

  it.each([["not a UUID", { groupId: "../../admin" }], ["missing", {}], ["no data", undefined], ["a number", { groupId: 5 }]])(
    "goes to the group list when the group id is %s",
    async (_n, data) => {
      const w = load();
      await click(w, data);
      expect(w.openWindow).toHaveBeenCalledWith("/chat");
    },
  );
});

describe("pushsubscriptionchange", () => {
  it("tells every open page, so one with a session saves the new subscription", async () => {
    const a = win(`${ORIGIN}/chat`);
    const b = win(`${ORIGIN}/profile`);
    const w = load({ windows: [a, b] });
    let done: Promise<unknown> = Promise.resolve();
    w.handlers.pushsubscriptionchange({ waitUntil: (p: Promise<unknown>) => void (done = p) });
    await done;
    expect(a.postMessage).toHaveBeenCalledWith({ type: "push-subscription-changed" });
    expect(b.postMessage).toHaveBeenCalledWith({ type: "push-subscription-changed" });
  });
});
