/* Push spike service worker (throwaway, branch spike/push).
 *
 * Registered with scope /spike-push only, so it never touches the real app or /sw.js.
 * It caches nothing and has no fetch handler: the browser handles every request as if it were not here.
 *
 * Payload sent by src/app/spike-push/send/route.ts:
 *   { title: string, body: string, url: string, badge: number | null, tag?: string }
 */
"use strict";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function setBadge(count) {
  // WorkerNavigator.setAppBadge: iOS 16.4+ home-screen apps, Chrome desktop. On Android the launcher
  // decides; Chrome may resolve without drawing anything.
  if (!("setAppBadge" in self.navigator)) return "unsupported";
  try {
    if (count && count > 0) await self.navigator.setAppBadge(count);
    else await self.navigator.clearAppBadge();
    return "ok";
  } catch (error) {
    return "error: " + (error && error.name);
  }
}

async function tellPages(message) {
  const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const page of pages) page.postMessage(message);
}

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let data = {};
      try {
        data = event.data ? event.data.json() : {};
      } catch {
        data = { body: event.data ? event.data.text() : "" };
      }
      const title = data.title || "Push spike";
      const url = new URL(data.url || "/spike-push", self.location.origin).href;

      // Every push must show a notification. iOS revokes a subscription that receives pushes
      // without one, and Chrome shows its own "site updated in the background" notice instead.
      await self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icons/icon-192.png",
        // Same tag replaces the previous notification instead of stacking (one per group in C.3).
        tag: data.tag || "spike",
        renotify: true,
        data: { url },
      });
      const badge = await setBadge(typeof data.badge === "number" ? data.badge : null);
      await tellPages({ type: "push", title, badge, at: new Date().toISOString() });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || self.location.origin + "/spike-push";
  event.waitUntil(
    (async () => {
      const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = pages.find((page) => new URL(page.url).pathname.startsWith("/spike-push"));
      if (open) {
        await open.focus();
        open.postMessage({ type: "clicked", url });
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});

// Not fired by Safari. Chrome fires it rarely. C.3 should also re-check the subscription on each app open.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(tellPages({ type: "subscriptionchange", at: new Date().toISOString() }));
});
