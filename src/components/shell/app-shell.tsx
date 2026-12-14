import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { homePath, type Account, type Role } from "@/lib/auth/session";

import { Nav, type NavItem } from "./nav";

// Add an item when its screen is built, so that the menu never leads nowhere.
const navItems: Record<Role, NavItem[]> = {
  admin: [
    { href: "/admin/users", label: "Users", icon: "users" },
    { href: "/admin/classes", label: "Classes", icon: "book" },
  ],
  teacher: [{ href: "/teacher", label: "Homework", icon: "book" }],
  student: [{ href: "/student", label: "Home", icon: "home" }],
};
const roleNames: Record<Role, string> = { admin: "Admin", teacher: "Teacher", student: "Student" };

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
            <Icon name="book" />
          </span>
          <span>Homework App</span>
        </Link>
        <div className="user">
          <div className="who">
            <strong>{account.full_name}</strong>
            <span>{roleNames[account.role]}</span>
          </div>
          <Link className="btn quiet small" href="/profile">
            Profile
          </Link>
          <SignOutButton />
        </div>
      </header>
      <Nav items={navItems[account.role]} />
      <main id="content" className="app-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
