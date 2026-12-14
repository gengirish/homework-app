import "server-only";

import type { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import type { userFilters } from "@/lib/contracts/users";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

import { likePattern, searchFilter } from "./search";

export const pageSize = 50;

type Status = Database["public"]["Enums"]["user_status"];
type Role = Database["public"]["Enums"]["user_role"];

export type UserRow = {
  id: string;
  name: string;
  role: Role;
  status: Status;
  /** Students: from student_contacts. Staff: from Auth, for this page of rows only. Null if unknown. */
  email: string | null;
  guardianPhone: string | null;
  /** The class of a student, or the subjects and classes of a teacher. */
  placement: string;
  mustChangePassword: boolean;
  emailDeliverable: boolean;
};

export type UserList = { rows: UserRow[]; total: number };

type Names = { classes: Map<string, string>; sections: Map<string, string>; subjects: Map<string, string> };

/** "Class 8-B": the class name and the section's letter. */
async function readNames(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Names> {
  const [classes, sections, subjects] = await Promise.all([
    supabase.from("classes").select("id, name"),
    supabase.from("sections").select("id, name, class_id"),
    supabase.from("subjects").select("id, name"),
  ]);
  if (classes.error || sections.error || subjects.error) throw new Error("Could not read the classes");
  const className = new Map(classes.data.map((row) => [row.id, row.name]));
  return {
    classes: className,
    sections: new Map(sections.data.map((row) => [row.id, `${className.get(row.class_id) ?? ""}-${row.name}`])),
    subjects: new Map(subjects.data.map((row) => [row.id, row.name])),
  };
}

/**
 * The login email of someone who has no row in student_contacts. It exists only in Auth, so we ask
 * Auth, for the people on this page only. It goes nowhere but the admin's own screen.
 */
async function authEmail(id: string): Promise<string | null> {
  const { data, error } = await createAdminClient().auth.admin.getUserById(id);
  return error ? null : (data.user?.email ?? null);
}

export async function listUsers(filters: z.output<typeof userFilters>): Promise<UserList> {
  await requireRole("admin");
  const supabase = await createClient();

  let query = supabase
    .from("profiles")
    .select("id, role, full_name, status", { count: "exact" })
    .order("full_name")
    .order("id")
    .range((filters.page - 1) * pageSize, filters.page * pageSize - 1);
  if (filters.role) query = query.eq("role", filters.role);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.q) {
    // Students can be found by email through student_contacts. Staff emails are only in Auth.
    const byEmail = await supabase
      .from("student_contacts")
      .select("student_id")
      .ilike("email", likePattern(filters.q))
      .limit(200);
    if (byEmail.error) throw new Error("Could not search the users");
    query = query.or(searchFilter(filters.q, byEmail.data.map((row) => row.student_id)));
  }
  const { data: people, count, error } = await query;
  if (error) throw new Error("Could not read the users");
  const ids = people.map((person) => person.id);
  if (ids.length === 0) return { rows: [], total: count ?? 0 };

  const studentIds = people.filter((person) => person.role === "student").map((person) => person.id);
  const teacherIds = people.filter((person) => person.role === "teacher").map((person) => person.id);
  const staffIds = people.filter((person) => person.role !== "student").map((person) => person.id);

  const [flags, contacts, members, assignments, names, staffEmails] = await Promise.all([
    supabase.rpc("admin_user_flags"),
    studentIds.length
      ? supabase.from("student_contacts").select("student_id, email, guardian_phone").in("student_id", studentIds)
      : { data: [], error: null },
    studentIds.length
      ? supabase.from("class_members").select("student_id, section_id").in("student_id", studentIds).is("ended_at", null)
      : { data: [], error: null },
    teacherIds.length
      ? supabase
          .from("teacher_assignments")
          .select("teacher_id, subject_id, class_id, section_id, student_id")
          .in("teacher_id", teacherIds)
          .is("ended_at", null)
      : { data: [], error: null },
    readNames(supabase),
    Promise.all(staffIds.map(async (id) => [id, await authEmail(id)] as const)),
  ]);
  if (flags.error || contacts.error || members.error || assignments.error) throw new Error("Could not read the users");

  const flagOf = new Map(flags.data.map((row) => [row.user_id, row]));
  const contactOf = new Map(contacts.data.map((row) => [row.student_id, row]));
  const sectionOf = new Map(members.data.map((row) => [row.student_id, row.section_id]));
  const emailOf = new Map(staffEmails);

  const rows = people.map<UserRow>((person) => {
    const contact = contactOf.get(person.id);
    const flag = flagOf.get(person.id);
    let placement = "";
    if (person.role === "student") {
      const section = sectionOf.get(person.id);
      placement = section ? (names.sections.get(section) ?? "") : "";
    } else if (person.role === "teacher") {
      placement = describeAssignments(
        assignments.data.filter((row) => row.teacher_id === person.id),
        names,
      );
    } else {
      placement = "School office";
    }
    return {
      id: person.id,
      name: person.full_name,
      role: person.role,
      status: person.status,
      email: person.role === "student" ? (contact?.email ?? null) : (emailOf.get(person.id) ?? null),
      guardianPhone: contact?.guardian_phone ?? null,
      placement,
      mustChangePassword: flag?.must_change_password ?? false,
      emailDeliverable: flag?.email_deliverable ?? true,
    };
  });
  return { rows, total: count ?? rows.length };
}

type Assignment = { subject_id: string; class_id: string | null; section_id: string | null; student_id: string | null };

/** "Maths: Class 8-B, Class 9; Science: 2 students" */
export function describeAssignments(rows: Assignment[], names: Names): string {
  const bySubject = new Map<string, string[]>();
  const single = new Map<string, number>();
  for (const row of rows) {
    const subject = names.subjects.get(row.subject_id) ?? "";
    if (row.student_id) {
      single.set(subject, (single.get(subject) ?? 0) + 1);
      continue;
    }
    const where = row.section_id ? names.sections.get(row.section_id) : names.classes.get(row.class_id ?? "");
    if (where) bySubject.set(subject, [...(bySubject.get(subject) ?? []), where]);
  }
  for (const subject of single.keys()) if (!bySubject.has(subject)) bySubject.set(subject, []);
  return [...bySubject.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([subject, places]) => {
      const count = single.get(subject);
      const parts = [...places.sort(), ...(count ? [`${count} ${count === 1 ? "student" : "students"}`] : [])];
      return `${subject}: ${parts.join(", ")}`;
    })
    .join("; ");
}

export type UserDetail = {
  id: string;
  role: Role;
  fullName: string;
  firstName: string;
  status: Status;
  loginEmail: string | null;
  mustChangePassword: boolean;
  emailDeliverable: boolean;
  /** Invited and not yet accepted: no password chosen. */
  invitePending: boolean;
  placement: string | null;
  contacts: {
    phone: string | null;
    address: string | null;
    guardianName: string | null;
    guardianPhone: string | null;
    whatsappOptIn: boolean;
    consentAt: string | null;
    consentMethod: string | null;
    consentLanguage: string | null;
    consentWithdrawnAt: string | null;
    consentBy: string | null;
  } | null;
};

/** Null when there is no such person, or when we may not read them: both look the same. */
export async function getUserDetail(id: string): Promise<UserDetail | null> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data: person, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, first_name, status")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not read the user");
  if (!person) return null;

  const isStudent = person.role === "student";
  const [flags, contact, member, names, auth] = await Promise.all([
    supabase.rpc("admin_user_flags"),
    isStudent
      ? supabase.from("student_contacts").select("*").eq("student_id", id).maybeSingle()
      : { data: null, error: null },
    isStudent
      ? supabase.from("class_members").select("section_id").eq("student_id", id).is("ended_at", null).maybeSingle()
      : { data: null, error: null },
    readNames(supabase),
    createAdminClient().auth.admin.getUserById(id),
  ]);
  if (flags.error || contact.error || member.error) throw new Error("Could not read the user");
  const flag = flags.data.find((row) => row.user_id === id);

  let consentBy: string | null = null;
  if (contact.data?.consent_recorded_by) {
    const who = await supabase.from("profiles").select("full_name").eq("id", contact.data.consent_recorded_by).maybeSingle();
    consentBy = who.data?.full_name ?? null;
  }
  const authUser = auth.error ? null : auth.data.user;

  return {
    id: person.id,
    role: person.role,
    fullName: person.full_name,
    firstName: person.first_name,
    status: person.status,
    loginEmail: isStudent ? (contact.data?.email ?? authUser?.email ?? null) : (authUser?.email ?? null),
    mustChangePassword: flag?.must_change_password ?? false,
    emailDeliverable: flag?.email_deliverable ?? true,
    invitePending: authUser ? !authUser.email_confirmed_at && !authUser.last_sign_in_at : false,
    placement: isStudent ? (member.data ? (names.sections.get(member.data.section_id) ?? null) : null) : null,
    contacts: contact.data
      ? {
          phone: contact.data.phone,
          address: contact.data.address,
          guardianName: contact.data.guardian_name,
          guardianPhone: contact.data.guardian_phone,
          whatsappOptIn: contact.data.whatsapp_opt_in,
          consentAt: contact.data.guardian_consent_at,
          consentMethod: contact.data.consent_method,
          consentLanguage: contact.data.consent_language,
          consentWithdrawnAt: contact.data.consent_withdrawn_at,
          consentBy,
        }
      : null,
  };
}

/** The sections a new student can be placed in, with the school year, because names repeat each year. Archived ones are left out. */
export async function listPlacements(): Promise<{ id: string; label: string }[]> {
  await requireRole("admin");
  const supabase = await createClient();
  const [classes, sections] = await Promise.all([
    supabase.from("classes").select("id, name, academic_year").is("archived_at", null),
    supabase.from("sections").select("id, name, class_id").is("archived_at", null),
  ]);
  if (classes.error || sections.error) throw new Error("Could not read the classes");
  const classOf = new Map(classes.data.map((row) => [row.id, row]));
  return sections.data
    .filter((section) => classOf.has(section.class_id))
    .map((section) => ({
      id: section.id,
      label: `${classOf.get(section.class_id)!.name}-${section.name} (${classOf.get(section.class_id)!.academic_year})`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
}
