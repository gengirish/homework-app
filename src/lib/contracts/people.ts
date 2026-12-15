import { z } from "zod";

import { t } from "@/lib/copy";
import type { Database } from "@/lib/supabase/types";

import {
  displayNameShape,
  id,
  idList,
  loginIdShape,
  newPassword,
  optionalEmail,
  optionalText,
  tick,
  withDisplayName,
  withLoginId,
} from "./fields";

/** Admin People screens (task B.7, design.md 7.5). Functions: admin_people, set_user_status, set_lead,
 * link_parent, unlink_parent; server only: create_user_records, approve_password_change,
 * approve_login_change, drop_push_subscriptions. */

export type Role = Database["public"]["Enums"]["user_role"];
export type Status = Database["public"]["Enums"]["user_status"];

export const roles = ["teacher", "student", "parent", "admin"] as const satisfies readonly Role[];
export const statuses = ["active", "suspended", "deactivated"] as const satisfies readonly Status[];

/**
 * One row of admin_people. Its left join gives a profile with no person_contacts row (the old homework
 * profiles) a null phone, suffix and email, which the generated type doesn't show. A contact field that
 * isn't text becomes null rather than failing the row, so one bad row can't take down the People list.
 */
export const personRow = z.object({
  person_id: z.string(),
  role: z.enum(roles),
  full_name: z.string(),
  display_name: z.string(),
  status: z.enum(statuses),
  is_lead: z.boolean(),
  phone: z.string().nullable().catch(null),
  login_suffix: z.string().nullable().catch(null),
  email: z.string().nullable().catch(null),
  created_at: z.string(),
});
export type PersonRow = z.infer<typeof personRow>;

const phoneMessages = { empty: t("people.form.err.phone_empty"), format: t("people.form.err.phone_format") };
const nameEmpty = t("people.form.err.name_empty");

/** Add a person. Only a lead may create an admin or a lead; the server and the database check again. */
export const createPersonForm = withDisplayName(
  withLoginId(
    z.object({
      role: z.enum(roles),
      ...displayNameShape(nameEmpty),
      ...loginIdShape(phoneMessages),
      email: optionalEmail,
      password: newPassword,
      isLead: tick,
      /** Parents only: students to link at once. */
      studentIds: idList(20),
    }),
    phoneMessages.format,
  ),
);

export const editPersonForm = withDisplayName(
  z.object({ personId: id, ...displayNameShape(nameEmpty), email: optionalEmail }),
);

export const loginChangeForm = withLoginId(
  z.object({ personId: id, ...loginIdShape(phoneMessages) }),
  phoneMessages.format,
);

/** The server asks for 12 characters when the person is an admin. */
export const resetPasswordForm = z.object({ personId: id, password: newPassword });

export const statusForm = z.object({ personId: id, status: z.enum(statuses), reason: optionalText(500) });

export const leadForm = z.object({ personId: id, isLead: tick });

export const linkForm = z.object({ parentId: id, studentId: id });

/** The People list filters, from the address bar. Anything odd counts as "no filter". */
export const peopleFilters = z.object({
  q: z.string().trim().max(100).catch("").default(""),
  role: z.enum(roles).optional().catch(undefined),
  status: z.enum(statuses).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
});
