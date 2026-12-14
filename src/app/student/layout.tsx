import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/session";

// Layouts don't run again when moving between pages, so every page calls requireRole too.
export default async function StudentLayout({ children }: LayoutProps<"/student">) {
  return <AppShell account={await requireRole("student")}>{children}</AppShell>;
}
