import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/session";

// Layouts don't run again when moving between pages, so the page calls requireRole too.
export default async function NotificationsLayout({ children }: LayoutProps<"/notifications">) {
  return <AppShell account={await requireRole()}>{children}</AppShell>;
}
