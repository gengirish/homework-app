import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingHomework() {
  return <Loading text={t("teacher.homework_list.loading")} />;
}
