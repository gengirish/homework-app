import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The only way to set a password. The database refuses any other (K5). The approval ends every session
 * of the person first, also when the new password is then refused.
 */
export async function setPassword(userId: string, password: string) {
  const admin = createAdminClient();
  const approved = await admin.rpc("approve_password_change", { p_user_id: userId });
  if (approved.error) return { error: { code: approved.error.message, status: 400 } };
  // Someone who never used their invite has an unconfirmed address, and Auth would refuse the password.
  const { error } = await admin.auth.admin.updateUserById(userId, { password, email_confirm: true });
  return { error };
}
