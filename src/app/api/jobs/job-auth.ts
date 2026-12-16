import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Scheduled jobs are called with `Authorization: Bearer <CRON_SECRET>`: Vercel Cron sends that header
 * itself, and pg_cron with pg_net can send it too (MC38). Compared in constant time, through hashes so
 * the lengths match. A secret shorter than 32 characters counts as not set. Any other caller gets 404
 * (R11.15).
 */
export function isScheduler(header: string | null, secret: string | undefined): boolean {
  if (!header || !secret || secret.length < 32) return false;
  const given = createHash("sha256").update(header).digest();
  const wanted = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(given, wanted);
}

export const notFound = () => new Response("Not found", { status: 404 });
