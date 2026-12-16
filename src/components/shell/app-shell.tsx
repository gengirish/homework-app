import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { ResyncPushSubscription } from "@/features/push";
import { homePath, type Account, type Role } from "@/lib/auth/session";
import { t } from "@/lib/copy";

import { APP_NAME } from "./app-name";
import { Nav, type NavItem } from "./nav";

// Add an item when its screen is built, so that the menu never leads nowhere.
const alerts: NavItem = { href: "/notifications", label: t("groups.menu.notifications"), icon: "bell" };
const chat: NavItem[] = [{ href: "/chat", label: t("groups.title"), icon: "chat" }, alerts];
const navItems: Record<Role, NavItem[]> = {
  admin: [
    { href: "/admin/people", label: t("people.title"), icon: "users" },
    { href: "/admin/groups", label: t("agroups.title"), icon: "chat" },
    { href: "/admin/moderation", label: t("flags.title"), icon: "flag" },
    alerts,
  ],
  teacher: chat,
  student: chat,
  parent: chat,
};

/** The role under the name. Parents see "Parent" here; the child's name is shown in groups only. */
function roleName(account: Account): string {
  if (account.role === "admin") return t(account.is_lead ? "role.lead" : "role.admin");
  if (account.role === "parent") return t("role.parent_unlinked");
  return t(`role.${account.role}`);
}

/** The header, menu and main area around every signed-in page. */
export function AppShell({ account, children }: { account: Account; children: ReactNode }) {
  return (
    <div className="app">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="app-header">
        <Link className="brand" href={homePath[account.role]}>
          <span className="brand-mark">
            <Icon name="chat" />
          </span>
          <span>{APP_NAME}</span>
        </Link>
        <div className="user">
          <div className="who">
            <strong>{account.display_name}</strong>
            <span>{roleName(account)}</span>
          </div>
          <Link className="btn quiet small" href="/profile">
            {t("groups.menu.password")}
          </Link>
          <SignOutButton />
        </div>
      </header>
      <Nav items={navItems[account.role]} />
      <ResyncPushSubscription />
      <main id="content" className="app-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
