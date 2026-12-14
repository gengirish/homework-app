"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js. Production only: in development a worker would keep serving old build files.
 * Renders nothing.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      /* The app works without it. */
    });
  }, []);
  return null;
}
