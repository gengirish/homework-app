import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Everything except build output, the manifest, the service worker, images and scheduled jobs,
  // which have no session: Vercel's scheduler calls them, and they have no public address there.
  matcher: [
    "/((?!_next/static|_next/image|api/jobs/|favicon.ico|manifest.webmanifest|sw.js|icons/|.*\\.(?:svg|png|ico)$).*)",
  ],
};
