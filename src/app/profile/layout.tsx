import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/session";

export default async function ProfileLayout({ children }: LayoutProps<"/profile">) {
  return <AppShell account={await requireRole()}>{children}</AppShell>;
}
