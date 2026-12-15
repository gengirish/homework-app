import { z } from "zod";

import { t } from "@/lib/copy";

import { id, idList, name, optionalText } from "./fields";

/** Admin Groups screens (task B.8, design.md 7.1). Functions: create_group, update_group, add_members,
 * remove_member, archive_group, restore_group. Labels are written directly under RLS. */

/** At most 200 current members in a group (MC19). */
export const GROUP_MAX_MEMBERS = 200;

export const groupForm = z.object({
  name: name(t("agroups.form.err.name_empty"), 60),
  subjectId: z.uuid(t("agroups.form.err.subject_empty")),
  classId: z.uuid(t("agroups.form.err.class_empty")),
});

export const editGroupForm = groupForm.extend({ groupId: id });

/** personIds: anyone picked; parentIds: linked parents still ticked (MC16). */
export const addMembersForm = z
  .object({ groupId: id, personIds: idList(GROUP_MAX_MEMBERS), parentIds: idList(GROUP_MAX_MEMBERS) })
  .refine(({ personIds, parentIds }) => personIds.length + parentIds.length > 0, {
    path: ["personIds"],
    message: "Choose at least one person.",
  });

/** parentIds: parents with no other child in the group, still ticked on the confirmation page (MC16). */
export const removeMemberForm = z.object({ groupId: id, personId: id, parentIds: idList(20) });

export const archiveForm = z.object({ groupId: id, reason: optionalText(500) });
export const restoreForm = z.object({ groupId: id });

export const subjectForm = z.object({ name: name("Enter a subject name.", 50) });
export const classForm = z.object({
  name: name("Enter a class name.", 50),
  academicYear: z.string().trim().regex(/^\d{4}-\d{2}$/, "Write the year like 2026-27."),
});

export const groupFilters = z.object({
  q: z.string().trim().max(100).catch("").default(""),
  archived: z.enum(["no", "yes"]).catch("no").default("no"),
  page: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
});
