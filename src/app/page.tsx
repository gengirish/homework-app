import { redirect } from "next/navigation";

import { homePath, requireRole } from "@/lib/auth/session";

export default async function HomePage() {
  const account = await requireRole();
  redirect(homePath[account.role]);
}
