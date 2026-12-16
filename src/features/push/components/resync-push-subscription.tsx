"use client";

import { useEffect } from "react";

import { resyncSubscription } from "../browser";

/**
 * Mount once in a signed-in layout. On each full load it saves this device's subscription again, and
 * when the service worker says the push service changed it (pushsubscriptionchange), it subscribes
 * again quietly. Renders nothing.
 */
export function ResyncPushSubscription() {
  useEffect(() => {
    void resyncSubscription();
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === "push-subscription-changed") void resyncSubscription({ again: true });
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);
  return null;
}
