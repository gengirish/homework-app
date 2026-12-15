import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingPage() {
  return <Loading text={t("student.dashboard.loading")} />;
}
