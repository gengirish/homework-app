import { AuthFrame } from "@/components/shell/auth-frame";
import { ButtonLink } from "@/components/ui/button";
import { StateBox } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

export default function NotFound() {
  return (
    <AuthFrame>
      <StateBox icon="info" title="Page not found" text={t("common.error_not_found")} heading="h1">
        <ButtonLink href="/" variant="secondary">
          Go to my home page
        </ButtonLink>
      </StateBox>
    </AuthFrame>
  );
}
