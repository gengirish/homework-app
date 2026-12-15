import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/session";

// Layouts don't run again when moving between pages, so every page calls requireRole too.
export default async function ChatLayout({ children }: LayoutProps<"/chat">) {
  return <AppShell account={await requireRole("teacher", "student", "parent")}>{children}</AppShell>;
}
