import { ButtonLink } from "@/components/ui/button";
import { StateBox } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function ModerationNotFound() {
  return (
    <StateBox icon="info" title={t("err.not_available")} heading="h1">
      <ButtonLink variant="secondary" href="/admin/moderation">
        {t("flags.title")}
      </ButtonLink>
    </StateBox>
  );
}
