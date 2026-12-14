import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

/** An invite or reset link that is expired, used or malformed. */
export function LinkProblem({ type, text }: { type: "invite" | "recovery"; text?: string }) {
  return (
    <div className="card">
      <Alert tone="bad" title="This link has stopped working">
        <p>{text ?? (type === "invite" ? t("auth.invite.expired") : t("auth.reset.link_expired"))}</p>
      </Alert>
      {type === "recovery" && (
        <ButtonLink block href="/forgot-password">
          Send me a new link
        </ButtonLink>
      )}
      <p style={{ margin: "1rem 0 0", textAlign: "center" }}>
        <Link href="/login">Back to sign in</Link>
      </p>
    </div>
  );
}
