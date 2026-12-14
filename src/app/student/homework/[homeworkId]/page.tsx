import { HomeworkView } from "@/features/submissions/components/homework-view";
import { getHomeworkPage, parseHomeworkId } from "@/features/submissions/queries";
import { getUploadLimits } from "@/features/files/queries";
import { requireRole } from "@/lib/auth/session";

export default async function HomeworkPage({ params }: PageProps<"/student/homework/[homeworkId]">) {
  const account = await requireRole("student");
  const homeworkId = parseHomeworkId((await params).homeworkId);
  const view = await getHomeworkPage(homeworkId, account.id, { open: true });
  // Only a draft can add files, so only then are the limits needed.
  const limits = view.editable ? await getUploadLimits() : null;
  return <HomeworkView view={view} homeworkId={homeworkId} limits={limits} />;
}
