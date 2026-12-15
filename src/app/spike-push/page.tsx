import type { Metadata } from "next";
import { connection } from "next/server";

import { SpikePush } from "./spike-push";

export const metadata: Metadata = {
  title: "Push spike",
  manifest: "/spike-push/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Push spike", statusBarStyle: "default" },
};

export default async function SpikePushPage() {
  // Read the key at request time, so one build works with keys set later in Vercel.
  await connection();
  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY ?? "";
  return <SpikePush vapidPublicKey={vapidPublicKey} />;
}
