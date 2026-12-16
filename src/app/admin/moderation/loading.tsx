import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingModeration() {
  return <Loading text={t("flags.loading")} />;
}
