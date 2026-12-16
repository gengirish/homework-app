import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingExport() {
  return <Loading text={t("common.loading")} />;
}
