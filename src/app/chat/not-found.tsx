import { ButtonLink } from "@/components/ui/button";
import { StateBox } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function ChatNotFound() {
  return (
    <StateBox icon="info" heading="h1" title={t("chat.err.not_found")}>
      <ButtonLink variant="secondary" href="/chat">
        {t("chat.header.back")}
      </ButtonLink>
    </StateBox>
  );
}
