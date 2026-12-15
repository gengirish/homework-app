import { parsePhoneNumberFromString, type PhoneNumber } from "libphonenumber-js";

/** What a list shows when a person has no phone on record. */
export const noPhone = "—";

const e164 = /^\+[1-9]\d{7,14}$/;

/**
 * libphonenumber-js returns undefined for text it can't read, but throws on anything that isn't a string
 * ("A text for parsing must be a string"). Database rows reach here as `unknown`, so check first.
 */
function parse(value: unknown): { text: string; number: PhoneNumber | undefined } | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (text === "") return null;
  try {
    return { text, number: parsePhoneNumberFromString(text) };
  } catch {
    return { text, number: undefined };
  }
}

/** "+44 7700 900123" for display, the text as stored if it can't be read, or "—" when there is none. Never throws. Admin screens only (rule 2). */
export function displayPhone(value: unknown): string {
  const parsed = parse(value);
  if (!parsed) return noPhone;
  return parsed.number ? parsed.number.formatInternational() : parsed.text;
}

/** The number in E.164 ("+447700900123"), or null when there is none or it can't be read. Never throws. */
export function toE164(value: unknown): string | null {
  const number = parse(value)?.number;
  return number && e164.test(number.number) ? number.number : null;
}
