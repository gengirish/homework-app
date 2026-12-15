import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingPeople() {
  return <Loading text={t("people.loading")} />;
}
