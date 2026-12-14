import { StateBox } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { InstallPrompt } from "@/features/pwa/install-prompt";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

// Replaced by the homework screens in phase 2.
export default async function StudentHomePage() {
  const account = await requireRole("student");
  return (
    <div className="page">
      <PageHead title={`Hello, ${account.first_name}`} />
      <StateBox icon="book" title="Homework is coming soon" text="You are signed in. Homework will appear here." />
      <InstallPrompt intro={t("student.dashboard.install_prompt")} />
    </div>
  );
}
