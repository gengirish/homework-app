import { AuthFrame } from "@/components/shell/auth-frame";
import { ButtonLink } from "@/components/ui/button";
import { StateBox } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function Forbidden() {
  return (
    <AuthFrame>
      <StateBox icon="lock" title="You can't open this page" text={t("common.no_permission")} heading="h1">
        <ButtonLink href="/" variant="secondary">
          Go to my home page
        </ButtonLink>
      </StateBox>
    </AuthFrame>
  );
}
