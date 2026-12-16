import { t, type MessageKey } from "@/lib/copy";

/** The reasons an admin may pick when hiding a message (copy 9.3); "other" asks for words. */
export const HIDE_REASONS = [
  { code: "wrong_info", key: "flags.hide.reason.wrong_info" },
  { code: "sent_by_mistake", key: "flags.hide.reason.sent_by_mistake" },
  { code: "contact", key: "flags.hide.reason.contact" },
  { code: "inappropriate", key: "flags.hide.reason.inappropriate" },
] as const satisfies readonly { code: string; key: MessageKey }[];

export const OTHER_REASON = "other";

/** The words saved with the original: the choice's text, or what the admin typed for "Other". */
export function reasonText(choice: string, other: string): string {
  if (choice === OTHER_REASON) return other.trim();
  const found = HIDE_REASONS.find((reason) => reason.code === choice);
  return found ? t(found.key) : "";
}

const flagKeys: Record<string, MessageKey> = {
  phone: "flags.row.reason_phone",
  email: "flags.row.reason_email",
  link: "flags.row.reason_link",
  phrase: "flags.row.reason_phrase",
  // The copy has no text of its own for number words yet (reported to the lead): the general one fits.
  number_words: "flags.row.reason_number_words",
};

/** The words for one flag code. An unknown code reads as the general text, never as the raw code. */
export function flagReasonText(code: string): string {
  return t(flagKeys[code] ?? "flags.row.reason_other");
}
