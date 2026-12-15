import type { Account } from "@/lib/auth/session";
import { t } from "@/lib/copy";

/** The role in words, for the person's own profile. A parent's "Parent of Riya" belongs to groups only. */
export function roleLabel(account: Pick<Account, "role" | "is_lead">): string {
  if (account.role === "admin") return t(account.is_lead ? "role.lead" : "role.admin");
  if (account.role === "parent") return t("role.parent_unlinked");
  return t(`role.${account.role}`);
}
