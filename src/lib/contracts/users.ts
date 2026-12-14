import { z } from "zod";

import { email, id, name, newPassword, optionalPhone, optionalText, rollNumber, tick } from "./fields";

const names = { fullName: name("a full name", 100), firstName: name("a first name", 50) };
const contacts = {
  phone: optionalPhone,
  address: optionalText(500),
  guardianName: optionalText(100),
  guardianPhone: optionalPhone,
};
export const roles = ["student", "teacher", "admin"] as const;
export const statuses = ["active", "suspended", "deactivated"] as const;

export const createUserForm = z.object({
  ...names,
  ...contacts,
  role: z.enum(roles),
  email,
  /** "temporary" is for an inbox that can't receive mail. */
  firstPassword: z.enum(["invite", "temporary"]),
  /** Students only. Empty means "place them later". */
  sectionId: z
    .union([z.literal(""), id])
    .optional()
    .transform((value) => value || null),
  rollNumber,
});

export const userNamesForm = z.object({ userId: id, ...names });
export const contactsForm = z.object({ studentId: id, ...contacts });
export const consentForm = z.object({
  studentId: id,
  given: z.enum(["yes", "no"]).transform((value) => value === "yes"),
  method: z.enum(["signed_form", "in_person", "message"]),
  language: z.enum(["en", "hi"]),
  optIn: tick,
});
export const statusForm = z.object({ userId: id, status: z.enum(statuses), reason: optionalText(500) });
export const emailChangeForm = z.object({ userId: id, email });
export const temporaryPasswordForm = z.object({ userId: id, password: newPassword, cannotReceiveMail: tick });
export const userForm = z.object({ userId: id });

/** The filters of the user list, from the address bar. Anything odd counts as "no filter". */
export const userFilters = z.object({
  q: z.string().trim().max(100).catch("").default(""),
  role: z.enum(roles).optional().catch(undefined),
  status: z.enum(statuses).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
});
