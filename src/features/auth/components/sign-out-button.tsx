import { SubmitButton } from "@/components/ui/button";
import { signOut } from "@/features/auth/sign-out";
import { t } from "@/lib/copy";

export function SignOutButton() {
  return (
    <form action={signOut} className="inline">
      <SubmitButton variant="quiet" small>
        {t("common.sign_out")}
      </SubmitButton>
    </form>
  );
}
