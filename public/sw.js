/* App-shell service worker.
 *
 * This app holds children's private data on phones that other people may use. So this worker stores
 * almost nothing: the one offline page, and public build files (an allow-list below). It never stores a
 * page, a data payload, an API answer, a Supabase request or a file link. Anything else is left alone:
 * no respondWith, so the browser handles it as if this worker did not exist.
 * It also shows push notifications (C.3): the title and body come from the server exactly as sent, because
 * the database has already left out phones, emails and links. The worker adds no message text of its own,
 * and keeps in a notification only the group id (design.md 9.4).
 * To change what may be stored, change ALLOWED_PREFIXES and update src/features/pwa/service-worker.test.ts.
 */
"use strict";

const VERSION = "v3";
const OFFLINE_CACHE = "hw-offline-" + VERSION;
const STATIC_CACHE = "hw-static-" + VERSION;
// Under /icons/ so the proxy lets it through without a session (see the matcher in src/proxy.ts).
const OFFLINE_URL = "/icons/offline.html";
// The cache name stays the same between releases, so cap it: the oldest files go first.
const MAX_STATIC_ENTRIES = 60;
// Build files are public and have the same bytes for everyone.
const ALLOWED_PREFIXES = ["/_next/static/", "/icons/"];

function isAllowedAsset(url) {
  if (url.origin !== self.location.origin) return false;
  if (url.pathname === OFFLINE_URL) return false; // kept in its own cache
  if (url.pathname.endsWith("/")) return false;
  if (url.searchParams.has("_rsc")) return false;
  // Next adds a deployment id to build file addresses. Icons have no reason to carry a query.
  if (url.search && !url.pathname.startsWith("/_next/static/")) return false;
  return ALLOWED_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
}

function isRscRequest(request) {
  return request.headers.has("RSC") || request.headers.has("Next-Router-State-Tree");
}

function storable(response) {
  return Boolean(response) && response.ok && response.status === 200 && response.type === "basic";
}

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_STATIC_ENTRIES; i++) await cache.delete(keys[i]);
}

async function offlinePage() {
  const cache = await caches.open(OFFLINE_CACHE);
  const found = await cache.match(OFFLINE_URL);
  return found || new Response("You are offline.", { status: 503, headers: { "Content-Type": "text/plain" } });
}

async function staticAsset(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (storable(response)) {
    await cache.put(request, response.clone());
    await trim(cache);
  }
  return response;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch(OFFLINE_URL, { cache: "reload" });
      if (!storable(response)) throw new Error("offline page not available");
      const cache = await caches.open(OFFLINE_CACHE);
      await cache.put(OFFLINE_URL, response);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = [OFFLINE_CACHE, STATIC_CACHE];
      for (const name of await caches.keys()) if (!keep.includes(name)) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isRscRequest(request) || url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate") {
    // Always the network. The cached page is shown only when the network fails.
    event.respondWith(fetch(request).catch(offlinePage));
    return;
  }
  if (isAllowedAsset(url)) event.respondWith(staticAsset(request));
});

// Push (design.md 9 and 14) -------------------------------------------------------------------------------

const GROUP_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const APP_NAME = "ClassChat"; // the app's own name, shown only if a push arrives with no readable title

/** The payload of one push, or null when it is not the JSON we send. Never throws. */
function readPayload(event) {
  try {
    const data = event.data ? event.data.json() : null;
    if (!data || typeof data !== "object") return null;
    return {
      title: typeof data.title === "string" ? data.title.slice(0, 200) : "",
      body: typeof data.body === "string" ? data.body.slice(0, 200) : "",
      groupId: typeof data.groupId === "string" && GROUP_ID.test(data.groupId) ? data.groupId.toLowerCase() : null,
      unread: Number.isInteger(data.unread) && data.unread >= 0 ? data.unread : null,
    };
  } catch {
    return null;
  }
}

async function showBadge(unread) {
  // Installed iPhone app (iOS 16.4+) and installed desktop app. Android's launcher shows its own dot.
  try {
    const nav = self.navigator;
    if (!nav) return;
    if (unread > 0 && nav.setAppBadge) await nav.setAppBadge(unread);
    else if (unread === 0 && nav.clearAppBadge) await nav.clearAppBadge();
  } catch {
    /* A badge is a nicety; the notification matters more. */
  }
}

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      const payload = readPayload(event);
      // Every push must show a notification: iOS cancels the subscription of a site that does not.
      const options = {
        body: payload ? payload.body : "",
        icon: "/icons/icon-192.png",
      };
      if (payload && payload.groupId) {
        // One notification per group: a new message replaces the last one (R11.9). renotify needs a tag:
        // without one the browser refuses to show anything.
        options.tag = "group-" + payload.groupId;
        options.renotify = true;
        options.data = { groupId: payload.groupId };
      }
      await self.registration.showNotification(payload && payload.title ? payload.title : APP_NAME, options);
      if (payload && payload.unread !== null) await showBadge(payload.unread);
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const groupId = event.notification.data && event.notification.data.groupId;
  const path = typeof groupId === "string" && GROUP_ID.test(groupId) ? "/chat/" + groupId.toLowerCase() : "/chat";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((w) => {
        try {
          return new URL(w.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });
      if (open) {
        try {
          await open.focus();
          if (open.navigate) await open.navigate(path);
          return;
        } catch {
          /* fall through and open a new window */
        }
      }
      await self.clients.openWindow(path);
    })(),
  );
});

// Chrome fires this rarely and Safari never does. The page asks again whenever it opens, so this only
// tells an open page to save the new subscription (the worker has no session to save it with).
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of windows) w.postMessage({ type: "push-subscription-changed" });
    })(),
  );
});
