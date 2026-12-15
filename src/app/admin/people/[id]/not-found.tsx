import { ButtonLink } from "@/components/ui/button";
import { StateBox } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

// A person who doesn't exist and one this admin may not see look the same.
export default function PersonNotFound() {
  return (
    <div className="page">
      <StateBox icon="info" title={t("err.not_available")} heading="h1">
        <ButtonLink href="/admin/people" variant="secondary">
          {t("people.title")}
        </ButtonLink>
      </StateBox>
    </div>
  );
}
