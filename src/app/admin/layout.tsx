import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/session";

// Layouts don't run again when moving between pages, so every page calls requireRole too.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AppShell account={await requireRole("admin")}>{children}</AppShell>;
}
