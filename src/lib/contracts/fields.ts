import { z } from "zod";

import { t } from "@/lib/copy";

/** Building blocks for the form contracts. The database checks every one of these rules again. */

export const id = z.uuid("Choose one from the list.");

export const name = (label: string, max: number) =>
  z.string().trim().min(1, `Enter ${label}.`).max(max, `Use ${max} characters or fewer.`);

/** An empty box means "nothing recorded". */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .optional()
    .transform((value) => value || null);

/** Login emails are compared without case, so they are stored in lower case. */
export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email(t("admin.users.create_error_email")).max(254, t("admin.users.create_error_email")));

/** Takes "90000 00001", "090000 00001" or "+91 90000 00001" and gives "+919000000001". */
export const optionalPhone = z
  .string()
  .optional()
  .transform((value, context) => {
    const digits = (value ?? "").replace(/[\s().-]/g, "");
    if (!digits) return null;
    const full = /^0?[6-9]\d{9}$/.test(digits) ? `+91${digits.slice(-10)}` : digits;
    if (/^\+[1-9]\d{7,14}$/.test(full)) return full;
    context.addIssue({ code: "custom", message: "Enter a 10-digit mobile number, like 90000 00001." });
    return z.NEVER;
  });

/** A tick box: sent as "on" when ticked, and not sent at all when empty. */
export const tick = z
  .string()
  .optional()
  .transform((value) => value === "on");

/** 72 is the most that Supabase Auth uses of a password. */
export const newPassword = z
  .string()
  .min(10, t("auth.password.error_short"))
  .max(72, "Use 72 characters or fewer.");

export const rollNumber = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || null)
  .pipe(
    z.coerce
      .number<string>("Enter a number.")
      .int("Enter a whole number.")
      .min(1, "Enter 1 or more.")
      .max(32767, "That number is too large.")
      .nullable(),
  );
