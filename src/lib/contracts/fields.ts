import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { z } from "zod";

import { t } from "@/lib/copy";

/** Building blocks for the form contracts. The database checks every one of these rules again. */

export const id = z.uuid("Choose one from the list.");

export const name = (message: string, max: number) =>
  z.string().trim().min(1, message).max(max, `Use ${max} characters or fewer.`);

/** An empty box means "nothing recorded". */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .optional()
    .transform((value) => value || null);

/** A record for admins only; nothing is ever sent to it (G-person_contacts-09). Empty means none. */
export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .transform((value) => value || null)
  .pipe(z.email(t("people.form.err.email_format")).max(254, t("people.form.err.email_format")).nullable());

/** A tick box: sent as "on" when ticked, and not sent at all when empty. */
export const tick = z
  .string()
  .optional()
  .transform((value) => value === "on");

/** Ids from ticked boxes named "name[]". Missing means none. */
export const idList = (max: number) => z.array(id).max(max).optional().default([]);

/** Teachers, students and parents: 8 characters (MC4). 72 is the most Supabase Auth uses of a password. */
export const PASSWORD_MIN = 8;
/** Admins: 12 characters (M1), checked by the server before it approves the change. */
export const ADMIN_PASSWORD_MIN = 12;

export const newPassword = z
  .string()
  .min(PASSWORD_MIN, t("signin.change_password.err_short", { min: PASSWORD_MIN }))
  .max(72, "Use 72 characters or fewer.");

export const isAdminPassword = (password: string) => password.length >= ADMIN_PASSWORD_MIN;

// Login IDs (design.md 6.1, MC2) -----------------------------------------------------------------

/** The countries offered first in the picker; all others follow in name order. */
export const firstCountries = ["AE", "US", "GB", "IN"] as const satisfies readonly CountryCode[];

export type LoginId = {
  /** E.164, such as +447700900123. */
  phone: string;
  /** One lower-case letter for a second person on the same phone (M2), or null. */
  suffix: string | null;
  /** phone followed by suffix: +447700900123b. */
  loginId: string;
};

/**
 * Reads what a person typed into the mobile number box. A trailing letter, with or without a space and
 * in either case, is the M2 letter. The browser and the server both call this, so they always agree.
 * Returns null when the number can't be a phone number in that country. This checks the length for the
 * country, not whether the number is in service: isValid() refuses the reserved test ranges such as
 * +44 7700 900xxx that seeds and tests must use, and a mistyped number only fails to sign in.
 */
export function toLoginId(country: string, typed: string): LoginId | null {
  // Only digits and the usual separators before the one optional letter.
  const match = typed.trim().match(/^(\+?[\d\s().-]+?)\s*([a-zA-Z])?$/);
  if (!match) return null;
  const number = parsePhoneNumberFromString(match[1] ?? "", country as CountryCode);
  if (!number || !number.isPossible() || !/^\+[1-9]\d{7,14}$/.test(number.number)) return null;
  const suffix = match[2] ? match[2].toLowerCase() : null;
  return { phone: number.number, suffix, loginId: number.number + (suffix ?? "") };
}

/**
 * The internal Auth address for a login ID: digits and letter without the plus, on LOGIN_EMAIL_DOMAIN
 * (design.md 6.2). Server only in practice; it is never shown or logged.
 */
export function loginEmail(loginId: string, domain: string): string {
  return `${loginId.slice(1)}@${domain}`;
}

/** The country picker and the number box. Pass the form's object to `withLoginId` to read them. */
export const loginIdShape = (messages: { empty: string; format: string }) => ({
  country: z.string().regex(/^[A-Z]{2}$/, messages.format),
  phone: z.string().trim().min(1, messages.empty).max(40, messages.format),
});

type WithLogin<T> = Omit<T, "country" | "phone"> & LoginId;

/** Turns the country and the typed number into a login ID, or marks the number box. */
export function withLoginId<T extends { country: string; phone: string }>(schema: z.ZodType<T>, format: string) {
  return schema.transform((value, context): WithLogin<T> => {
    const login = toLoginId(value.country, value.phone);
    if (!login) {
      context.addIssue({ code: "custom", path: ["phone"], message: format });
      return z.NEVER;
    }
    const rest: Record<string, unknown> = { ...value };
    delete rest.country;
    return { ...rest, ...login } as WithLogin<T>;
  });
}

/**
 * The name shown in groups: the display name, or the full name when that box is empty
 * (copy people.form.display_name.helper). 40 characters at most, as the database checks.
 */
export const displayNameShape = (emptyMessage: string) => ({
  fullName: name(emptyMessage, 100),
  displayName: optionalText(40),
});

export function withDisplayName<T extends { fullName: string; displayName: string | null }>(schema: z.ZodType<T>) {
  return schema.transform((value, context): T & { displayName: string } => {
    const shown = value.displayName ?? value.fullName;
    if (shown.length > 40) {
      context.addIssue({ code: "custom", path: ["displayName"], message: "Use 40 characters or fewer." });
      return z.NEVER;
    }
    return { ...value, displayName: shown };
  });
}
