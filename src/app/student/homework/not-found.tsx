import { ButtonLink } from "@/components/ui/button";
import { StateBox } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

/** A missing homework and one that isn't theirs look the same (R5.7). */
export default function HomeworkNotFound() {
  return (
    <div className="page">
      <StateBox icon="lock" title="You do not have access to this page" text={t("student.homework.no_permission")} heading="h1">
        <ButtonLink variant="secondary" href="/student">
          Back to my homework
        </ButtonLink>
      </StateBox>
    </div>
  );
}
