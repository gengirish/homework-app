import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingPushHealth() {
  return <Loading text={t("common.loading")} />;
}
