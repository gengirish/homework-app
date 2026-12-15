import { t } from "@/lib/copy";
import { errorCode, errorText } from "@/lib/errors";

type DatabaseError = { code?: string; message: string };

/** What `publish_homework` calls each missing part, in plain words. */
const fieldWords: Record<string, string> = {
  title: "a title",
  subject: "a subject",
  pdf: "a PDF",
  deadline: "a deadline",
  max_marks: "the maximum marks",
  targets: "who it is for",
};

/** "a PDF, a deadline and who it is for". Names we do not know are left out. */
export function missingWords(names: string[]): string {
  const words = names.map((name) => fieldWords[name]).filter((word): word is string => Boolean(word));
  if (words.length === 0) return "the missing details";
  if (words.length === 1) return words[0];
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** `incomplete:pdf,deadline` gives ["pdf", "deadline"]. */
export function missingNames(message: string): string[] {
  const list = message.split(":")[1] ?? "";
  return list
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

/** For `save_homework`. A student who is not the teacher's is refused with 42501 or with its own code. */
export function saveErrorText(error: DatabaseError): string {
  if (error.code === "42501") return t("teacher.homework_create.error_unassigned");
  return errorText(error);
}

/** For `publish_homework`. A code we do not know gets the screen's own "nothing was sent". */
export function publishErrorText(error: DatabaseError): string {
  if (error.code === "42501") return t("common.no_permission_item");
  const code = errorCode(error);
  if (!code) return t("teacher.homework_create.publish_error");
  return errorText(error, {}, { fields: missingWords(missingNames(error.message)) });
}

/** For groups: a taken name, and a member the teacher does not teach. */
export function groupErrorText(error: DatabaseError): string {
  if (error.code === "23505") return t("teacher.homework_create.group_name_taken");
  if (error.code === "42501") return t("teacher.homework_create.error_unassigned");
  return errorText(error);
}

export const isTakenName = (error: DatabaseError) => error.code === "23505";
