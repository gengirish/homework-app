"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Puts the device's own time zone into the address, so the server counts the admin's days (M13).
 * Nothing is drawn. It replaces the address only when the zone is missing or different.
 */
export function PushHealthZone({ days, current }: { days: number; current: string | undefined }) {
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    // The address already asks for this zone but the server refused it: don't ask again (no loop).
    if (new URLSearchParams(window.location.search).get("tz") === zone) return;
    if (zone && zone !== current) router.replace(`${path}?days=${days}&tz=${encodeURIComponent(zone)}`);
  }, [router, path, days, current]);
  return null;
}
