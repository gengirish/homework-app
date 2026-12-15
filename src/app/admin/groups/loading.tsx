import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingGroups() {
  return <Loading text={t("agroups.loading")} />;
}
