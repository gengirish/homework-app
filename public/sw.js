/* App-shell service worker.
 *
 * This app holds children's private data on phones that other people may use. So this worker stores
 * almost nothing: the one offline page, and public build files (an allow-list below). It never stores a
 * page, a data payload, an API answer, a Supabase request or a file link. Anything else is left alone:
 * no respondWith, so the browser handles it as if this worker did not exist.
 * To change what may be stored, change ALLOWED_PREFIXES and update src/features/pwa/service-worker.test.ts.
 */
"use strict";

const VERSION = "v2";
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
