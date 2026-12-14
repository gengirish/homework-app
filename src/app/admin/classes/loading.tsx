import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingClasses() {
  return <Loading text={t("admin.classes.loading")} />;
}
