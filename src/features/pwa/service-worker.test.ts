import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

import { beforeEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://homework.example.com";
const SOURCE = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
const OFFLINE = "/icons/offline.html";

type Handler = (event: Record<string, unknown>) => void;
type FakeResponse = { ok: boolean; status: number; type: string; body: string; clone: () => FakeResponse };
type Req = ReturnType<typeof request>;
type Worker = ReturnType<typeof loadWorker>;

function res(body: string, init: { ok?: boolean; status?: number; type?: string } = {}): FakeResponse {
  const r: FakeResponse = {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    type: init.type ?? "basic",
    body,
    clone: () => ({ ...r }),
  };
  return r;
}

/** A CacheStorage that keeps what is put in it, in insertion order, like the real one. */
function fakeCaches() {
  const stores = new Map<string, Map<string, FakeResponse>>();
  const key = (r: unknown) => (typeof r === "string" ? r : (r as { url: string }).url);
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name)!;
    return {
      match: async (r: unknown) => m.get(key(r)),
      put: async (r: unknown, v: FakeResponse) => void m.set(key(r), v),
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (r: unknown) => m.delete(key(r)),
    };
  };
  return { stores, open, keys: async () => [...stores.keys()], delete: async (name: string) => stores.delete(name) };
}

function loadWorker(network: (url: string) => Promise<FakeResponse>) {
  const handlers: Record<string, Handler> = {};
  const caches = fakeCaches();
  const fetchMock = vi.fn((input: unknown) => network(typeof input === "string" ? input : (input as { url: string }).url));
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, h: Handler) => void (handlers[type] = h),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };
  class PlainResponse {
    constructor(
      public body: string,
      public init: { status?: number },
    ) {}
    get status() {
      return this.init.status ?? 200;
    }
  }
  vm.runInNewContext(SOURCE, { self, caches, fetch: fetchMock, URL, Response: PlainResponse, Error, Boolean, Promise });
  return { handlers, caches, fetchMock, self };
}

function request(
  path: string,
  init: { method?: string; mode?: string; headers?: Record<string, string>; origin?: string } = {},
) {
  return {
    url: (init.origin ?? ORIGIN) + path,
    method: init.method ?? "GET",
    mode: init.mode ?? "no-cors",
    headers: new Headers(init.headers),
  };
}

/** Runs a fetch event. Returns undefined when the worker left the request alone (no respondWith). */
async function dispatch(w: Worker, req: Req) {
  let answer: Promise<unknown> | undefined;
  w.handlers.fetch({ request: req, respondWith: (p: Promise<unknown>) => void (answer = p) });
  return answer === undefined ? undefined : await answer;
}

async function installAndActivate(w: Worker) {
  let p: Promise<unknown> = Promise.resolve();
  w.handlers.install({ waitUntil: (x: Promise<unknown>) => void (p = x) });
  await p;
  w.handlers.activate({ waitUntil: (x: Promise<unknown>) => void (p = x) });
  await p;
}

const allCachedUrls = (w: Worker) => [...w.caches.stores.values()].flatMap((m) => [...m.keys()]);
const navigation = (path: string, extra: Parameters<typeof request>[1] = {}) =>
  request(path, { mode: "navigate", ...extra });

let w: Worker;
beforeEach(async () => {
  w = loadWorker(async (url) => res("body of " + url));
  await installAndActivate(w);
});

describe("install", () => {
  it("stores the offline page and nothing else", () => {
    expect(allCachedUrls(w)).toEqual([OFFLINE]);
    expect(w.self.skipWaiting).toHaveBeenCalled();
  });
  it("fails the install when the offline page cannot be fetched", async () => {
    const bad = loadWorker(async () => res("x", { ok: false, status: 500 }));
    let p: Promise<unknown> = Promise.resolve();
    bad.handlers.install({ waitUntil: (x: Promise<unknown>) => void (p = x) });
    await expect(p).rejects.toThrow();
  });
});

describe("requests the worker leaves alone", () => {
  const alone: [string, string, Parameters<typeof request>[1]?][] = [
    ["an API call", "/api/jobs/reminders"],
    ["a data request with the RSC header", "/student/homework", { headers: { RSC: "1" } }],
    ["a router state header", "/student", { headers: { "Next-Router-State-Tree": "x" } }],
    ["an _rsc query", "/student?_rsc=abc"],
    ["an _rsc query on a build file", "/_next/static/chunks/a.js?_rsc=1"],
    ["a POST to a build file path", "/_next/static/chunks/a.js", { method: "POST" }],
    ["a POST to a page", "/login", { method: "POST" }],
    ["a Supabase request", "/rest/v1/profiles", { origin: "https://abc.supabase.co" }],
    ["a signed storage URL", "/storage/v1/object/sign/homework/f.pdf?token=t", { origin: "https://abc.supabase.co" }],
    ["a same-origin signed file link", "/files/download?token=t"],
    ["a build file on another origin", "/_next/static/chunks/a.js", { origin: "https://cdn.example.com" }],
    ["an icon with a query", "/icons/icon-192.png?x=1"],
    ["a file outside the allow-list", "/uploads/work.pdf"],
    ["a page loaded by a script", "/student/homework"],
    ["a path that only looks like the prefix", "/_next/staticfoo/a.js"],
    ["a directory under the prefix", "/icons/"],
    ["the offline page asked for directly", OFFLINE],
  ];
  it.each(alone)("%s", async (_name, path, init) => {
    expect(await dispatch(w, request(path, init))).toBeUndefined();
  });
  it("does not store any of them", async () => {
    for (const [, path, init] of alone) await dispatch(w, request(path, init));
    expect(allCachedUrls(w)).toEqual([OFFLINE]);
  });
});

describe("navigation", () => {
  it("always goes to the network, and never stores the page", async () => {
    const r = (await dispatch(w, navigation("/student"))) as FakeResponse;
    expect(r.body).toBe("body of " + ORIGIN + "/student");
    expect(allCachedUrls(w)).toEqual([OFFLINE]);
  });
  it("does not answer from a cache even when the same page was fetched before", async () => {
    await dispatch(w, navigation("/student"));
    w.fetchMock.mockImplementationOnce(async () => res("fresh"));
    const r = (await dispatch(w, navigation("/student"))) as FakeResponse;
    expect(r.body).toBe("fresh");
  });
  it("passes an error page through", async () => {
    w.fetchMock.mockImplementationOnce(async () => res("nope", { ok: false, status: 500 }));
    const r = (await dispatch(w, navigation("/student"))) as FakeResponse;
    expect(r.status).toBe(500);
  });
  it("shows the offline page when the network fails", async () => {
    w.fetchMock.mockImplementationOnce(async () => {
      throw new TypeError("network");
    });
    const r = (await dispatch(w, navigation("/student"))) as FakeResponse;
    expect(r.body).toContain(OFFLINE);
  });
  it("gives a plain 503 if the offline page is somehow missing", async () => {
    w.caches.stores.clear();
    w.fetchMock.mockImplementationOnce(async () => {
      throw new TypeError("network");
    });
    const r = (await dispatch(w, navigation("/student"))) as unknown as { status: number };
    expect(r.status).toBe(503);
  });
  it("leaves an RSC navigation alone", async () => {
    expect(await dispatch(w, navigation("/student", { headers: { RSC: "1" } }))).toBeUndefined();
  });
  it("leaves a cross-origin or POST navigation alone", async () => {
    expect(await dispatch(w, navigation("/", { origin: "https://other.example.com" }))).toBeUndefined();
    expect(await dispatch(w, navigation("/login", { method: "POST" }))).toBeUndefined();
  });
});

describe("allow-listed build files", () => {
  it("stores a /_next/static file (with a deployment id) and then serves it from the cache", async () => {
    const path = "/_next/static/chunks/app-1.js?dpl=abc";
    await dispatch(w, request(path));
    expect(allCachedUrls(w)).toContain(ORIGIN + path);
    w.fetchMock.mockClear();
    const r = (await dispatch(w, request(path))) as FakeResponse;
    expect(r.body).toContain("app-1.js");
    expect(w.fetchMock).not.toHaveBeenCalled();
  });
  it("stores an /icons file", async () => {
    await dispatch(w, request("/icons/icon-192.png"));
    expect(allCachedUrls(w)).toContain(ORIGIN + "/icons/icon-192.png");
  });
  it.each([
    ["an opaque response", { type: "opaque", ok: false, status: 0 }],
    ["a redirect-type response", { type: "opaqueredirect", ok: false, status: 0 }],
    ["a cross-origin (cors) response", { type: "cors" }],
    ["a 404", { ok: false, status: 404 }],
    ["a partial 206", { status: 206 }],
  ])("serves but does not store %s", async (_n, init) => {
    w.fetchMock.mockImplementationOnce(async () => res("x", init));
    const r = await dispatch(w, request("/_next/static/chunks/b.js"));
    expect(r).toBeDefined();
    expect(allCachedUrls(w)).toEqual([OFFLINE]);
  });
  it("keeps the static cache under its size limit, dropping the oldest first", async () => {
    for (let i = 0; i < 75; i++) await dispatch(w, request(`/_next/static/chunks/f${i}.js`));
    const keys = [...w.caches.stores.get("hw-static-v1")!.keys()];
    expect(keys).toHaveLength(60);
    expect(keys[0]).toBe(ORIGIN + "/_next/static/chunks/f15.js");
    expect(keys.at(-1)).toBe(ORIGIN + "/_next/static/chunks/f74.js");
  });
});

describe("activate", () => {
  it("removes caches from older versions and any other cache, and keeps the current ones", async () => {
    const old = loadWorker(async () => res("x"));
    await (await old.caches.open("hw-static-v0")).put("https://x/_next/static/a.js", res("old"));
    await (await old.caches.open("some-page-cache")).put("https://x/student", res("private"));
    await installAndActivate(old);
    expect(await old.caches.keys()).toEqual(["hw-offline-v1"]);
    expect(old.self.clients.claim).toHaveBeenCalled();
  });
});

describe("the cache never holds anything private", () => {
  it("after a mixed session, only the offline page and public build files are stored", async () => {
    for (const p of ["/student/homework/123", "/api/files/sign", "/profile?x=1"]) await dispatch(w, navigation(p));
    for (const p of ["/_next/static/chunks/c.js", "/icons/icon-512.png"]) await dispatch(w, request(p));
    await dispatch(w, request("/student", { headers: { RSC: "1" } }));
    await dispatch(w, request("/rest/v1/submissions", { origin: "https://abc.supabase.co" }));
    for (const url of allCachedUrls(w)) {
      expect(url === OFFLINE || url.startsWith(ORIGIN + "/_next/static/") || url.startsWith(ORIGIN + "/icons/")).toBe(true);
    }
  });
});
