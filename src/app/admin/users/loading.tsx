import { Loading } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function LoadingUsers() {
  return <Loading text={t("admin.users.loading")} />;
}
