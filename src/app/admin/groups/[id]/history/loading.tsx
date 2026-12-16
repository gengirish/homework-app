import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingHistory() {
  return <Loading text={t("history.loading")} />;
}
