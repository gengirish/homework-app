import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingOneHomework() {
  return <Loading text={t("teacher.homework_list.loading")} />;
}
