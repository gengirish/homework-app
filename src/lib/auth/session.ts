import "server-only";

import { forbidden, redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type Role = Database["public"]["Enums"]["user_role"];
export type Account = Database["public"]["Functions"]["my_account"]["Returns"][number];

/** Admins land on People; everyone else on their groups (design.md 7). */
export const homePath: Record<Role, string> = {
  admin: "/admin",
  teacher: "/chat",
  student: "/chat",
  parent: "/chat",
};

/**
 * The signed-in person, read from the database and never from the token. Asks Auth whether the
 * session still exists, so signing out elsewhere counts at once. Null when signed out, or when the
 * login has no profile.
 */
export const getAccount = cache(async (): Promise<Account | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const account = await supabase.rpc("my_account").maybeSingle();
  if (account.error) throw new Error("Could not read the account");
  return account.data;
});

/**
 * Call this first in every page, layout and server action. Sends people who can't act to the page
 * that says why, and anyone with another role to the no-permission page.
 * The database checks all of this again on every query (rule 8).
 */
export async function requireRole(...roles: Role[]): Promise<Account> {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (account.status !== "active") redirect("/account-paused");
  if (roles.length > 0 && !roles.includes(account.role)) forbidden();
  return account;
}
