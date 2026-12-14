import { StateBox } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { InstallPrompt } from "@/features/pwa/install-prompt";
import { requireRole } from "@/lib/auth/session";

// Replaced by the homework screens in phase 2.
export default async function TeacherHomePage() {
  const account = await requireRole("teacher");
  return (
    <div className="page">
      <PageHead title={`Hello, ${account.first_name}`} />
      <StateBox icon="book" title="Homework is coming soon" text="You are signed in. Homework will appear here." />
      <InstallPrompt />
    </div>
  );
}
