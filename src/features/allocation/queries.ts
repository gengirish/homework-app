import "server-only";

import { createClient } from "@/lib/supabase/server";

import { groupNeedsTeacher, latestVersions, type NeedsTeacherGroup } from "./needs-teacher";
import { teachersFor, type AssignmentRow, type Placement } from "./teaching";

/**
 * Everything the allocation screens read. Each page makes a handful of queries and joins names in
 * the database or in memory: never one query per row. A school has about 500 students, so lists
 * that are filtered in memory stay under the 1000 rows an API response holds.
 */

type Client = Awaited<ReturnType<typeof createClient>>;

/** Throws a plain error so that error.tsx shows the general text. Never shows the database message. */
function ok<T>(result: { data: T | null; error: unknown }): T {
  if (result.error || result.data === null) throw new Error("Could not read classes and allocation");
  return result.data;
}

const assignmentColumns =
  "id, teacher_id, subject_id, class_id, section_id, student_id, ended_at, " +
  "teacher:profiles!teacher_assignments_teacher_id_fkey(full_name, status), subject:subjects(name)";

type AssignmentResult = {
  id: string;
  teacher_id: string;
  subject_id: string;
  class_id: string | null;
  section_id: string | null;
  student_id: string | null;
  ended_at: string | null;
  teacher: { full_name: string; status: string } | null;
  subject: { name: string } | null;
};

export type NamedAssignment = AssignmentRow & { teacherName: string; teacherStatus: string; subjectName: string };

const toAssignment = (a: AssignmentResult): NamedAssignment => ({
  id: a.id,
  teacherId: a.teacher_id,
  subjectId: a.subject_id,
  classId: a.class_id,
  sectionId: a.section_id,
  studentId: a.student_id,
  endedAt: a.ended_at,
  teacherName: a.teacher?.full_name ?? "Unknown teacher",
  teacherStatus: a.teacher?.status ?? "deactivated",
  subjectName: a.subject?.name ?? "Unknown subject",
});

// Classes, sections, subjects -------------------------------------------------------------------

export type ClassSummary = {
  id: string;
  name: string;
  academicYear: string;
  archived: boolean;
  students: number;
  subjects: number;
  sections: { id: string; name: string; archived: boolean; students: number }[];
};

/** All classes with their sections and counts, from four queries. Archived ones only when asked. */
export async function listClasses(showArchived: boolean): Promise<ClassSummary[]> {
  const supabase = await createClient();
  const [classes, sections, members, assignments] = await Promise.all([
    supabase.from("classes").select("id, name, academic_year, archived_at").order("name"),
    supabase.from("sections").select("id, class_id, name, archived_at").order("name"),
    supabase.from("class_members").select("class_id, section_id").is("ended_at", null),
    supabase.from("teacher_assignments").select("class_id, subject_id").is("ended_at", null).not("class_id", "is", null),
  ]);
  const perSection = new Map<string, number>();
  const perClass = new Map<string, number>();
  for (const m of ok(members)) {
    perSection.set(m.section_id, (perSection.get(m.section_id) ?? 0) + 1);
    perClass.set(m.class_id, (perClass.get(m.class_id) ?? 0) + 1);
  }
  const subjectsPerClass = new Map<string, Set<string>>();
  for (const a of ok(assignments)) {
    const set = subjectsPerClass.get(a.class_id!) ?? new Set<string>();
    set.add(a.subject_id);
    subjectsPerClass.set(a.class_id!, set);
  }
  const allSections = ok(sections);
  return ok(classes)
    .filter((c) => showArchived || !c.archived_at)
    .map((c) => ({
      id: c.id,
      name: c.name,
      academicYear: c.academic_year,
      archived: c.archived_at !== null,
      students: perClass.get(c.id) ?? 0,
      subjects: subjectsPerClass.get(c.id)?.size ?? 0,
      sections: allSections
        .filter((s) => s.class_id === c.id && (showArchived || !s.archived_at))
        .map((s) => ({
          id: s.id,
          name: s.name,
          archived: s.archived_at !== null,
          students: perSection.get(s.id) ?? 0,
        })),
    }));
}

export type SubjectRow = { id: string; name: string; archived: boolean };

/** Archived subjects are hidden unless asked for. */
export async function listSubjects(showArchived: boolean): Promise<SubjectRow[]> {
  const supabase = await createClient();
  const rows = ok(await supabase.from("subjects").select("id, name, archived_at").order("name"));
  return rows
    .filter((s) => showArchived || !s.archived_at)
    .map((s) => ({ id: s.id, name: s.name, archived: s.archived_at !== null }));
}

export type OpenSection = { id: string; classId: string; label: string };

/**
 * Sections that can take a student: neither the section nor its class is archived. The year is in the
 * label because two years can both have a Class 8-A.
 */
export async function listOpenSections(): Promise<OpenSection[]> {
  const supabase = await createClient();
  const rows = ok(
    await supabase
      .from("sections")
      .select("id, class_id, name, classes!inner(name, academic_year, archived_at)")
      .is("archived_at", null)
      .is("classes.archived_at", null),
  );
  return rows
    .map((s) => ({ id: s.id, classId: s.class_id, label: `${s.classes.name}-${s.name} (${s.classes.academic_year})` }))
    .sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
}

export type TeacherOption = { id: string; name: string };

/** Only teachers whose status is active can be chosen. */
export async function listActiveTeachers(): Promise<TeacherOption[]> {
  const supabase = await createClient();
  const rows = ok(
    await supabase.from("profiles").select("id, full_name").eq("role", "teacher").eq("status", "active").order("full_name"),
  );
  return rows.map((p) => ({ id: p.id, name: p.full_name }));
}

// Classes and sections: one page each ------------------------------------------------------------

export async function getClass(classId: string) {
  const supabase = await createClient();
  const [found, sections, members, assignments] = await Promise.all([
    supabase.from("classes").select("id, name, academic_year, archived_at").eq("id", classId).maybeSingle(),
    supabase.from("sections").select("id, name, archived_at").eq("class_id", classId).order("name"),
    supabase.from("class_members").select("section_id").eq("class_id", classId).is("ended_at", null),
    supabase
      .from("teacher_assignments")
      .select(assignmentColumns)
      .eq("class_id", classId)
      .is("ended_at", null)
      .returns<AssignmentResult[]>(),
  ]);
  if (found.error) throw new Error("Could not read the class");
  if (!found.data) return null;
  const perSection = new Map<string, number>();
  for (const m of ok(members)) perSection.set(m.section_id, (perSection.get(m.section_id) ?? 0) + 1);
  return {
    id: found.data.id,
    name: found.data.name,
    academicYear: found.data.academic_year,
    archived: found.data.archived_at !== null,
    sections: ok(sections).map((s) => ({
      id: s.id,
      name: s.name,
      archived: s.archived_at !== null,
      students: perSection.get(s.id) ?? 0,
    })),
    /** Whole-class and section assignments. */
    assignments: ok(assignments).map(toAssignment),
  };
}

export type SectionStudent = { id: string; name: string; rollNumber: number | null };

export async function getSection(classId: string, sectionId: string) {
  const supabase = await createClient();
  const [section, members, classAssignments, direct] = await Promise.all([
    supabase
      .from("sections")
      .select("id, name, archived_at, class_id, classes!inner(name, academic_year, archived_at)")
      .eq("id", sectionId)
      .eq("class_id", classId)
      .maybeSingle(),
    supabase
      .from("class_members")
      .select("student_id, roll_number, profiles!class_members_student_id_fkey(full_name, status)")
      .eq("section_id", sectionId)
      .is("ended_at", null),
    supabase
      .from("teacher_assignments")
      .select(assignmentColumns)
      .eq("class_id", classId)
      .is("ended_at", null)
      .returns<AssignmentResult[]>(),
    // Direct assignments are few, so all of them are read once and picked from in memory.
    supabase
      .from("teacher_assignments")
      .select(assignmentColumns)
      .not("student_id", "is", null)
      .is("ended_at", null)
      .returns<AssignmentResult[]>(),
  ]);
  if (section.error) throw new Error("Could not read the section");
  if (!section.data) return null;
  const placement: Placement = { classId, sectionId };
  const studentIds = new Set(ok(members).map((m) => m.student_id));
  const assignments = [
    ...ok(classAssignments).map(toAssignment),
    ...ok(direct)
      .map(toAssignment)
      .filter((a) => a.studentId && studentIds.has(a.studentId)),
  ];
  const students: SectionStudent[] = ok(members)
    .filter((m) => m.profiles?.status !== "deactivated")
    .map((m) => ({ id: m.student_id, name: m.profiles?.full_name ?? "Student", rollNumber: m.roll_number }))
    .sort((a, b) => (a.rollNumber ?? 1e6) - (b.rollNumber ?? 1e6) || a.name.localeCompare(b.name));
  return {
    id: section.data.id,
    name: section.data.name,
    archived: section.data.archived_at !== null,
    classId,
    className: section.data.classes.name,
    academicYear: section.data.classes.academic_year,
    assignments,
    placement,
    students,
  };
}

// Students ---------------------------------------------------------------------------------------

export type PlacedMember = { classId: string; sectionId: string; rollNumber: number | null; label: string };

/** Where every current student is, from one query. */
export async function currentPlacements(supabase?: Client): Promise<Map<string, PlacedMember>> {
  const client = supabase ?? (await createClient());
  const rows = ok(
    await client
      .from("class_members")
      .select("student_id, class_id, section_id, roll_number, sections!inner(name, classes!inner(name))")
      .is("ended_at", null),
  );
  return new Map(
    rows.map((m) => [
      m.student_id,
      {
        classId: m.class_id,
        sectionId: m.section_id,
        rollNumber: m.roll_number,
        label: `${m.sections.classes.name}-${m.sections.name}`,
      },
    ]),
  );
}

export type UnplacedStudent = { id: string; name: string };

/** Students who are in no section, so they are easy to find and place. */
export async function listUnplacedStudents(): Promise<UnplacedStudent[]> {
  const supabase = await createClient();
  const [students, placed] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("role", "student").neq("status", "deactivated").order("full_name"),
    supabase.from("class_members").select("student_id").is("ended_at", null),
  ]);
  const inSection = new Set(ok(placed).map((m) => m.student_id));
  return ok(students)
    .filter((s) => !inSection.has(s.id))
    .map((s) => ({ id: s.id, name: s.full_name }));
}

export async function getStudent(studentId: string) {
  const supabase = await createClient();
  const [profile, member] = await Promise.all([
    supabase.from("profiles").select("id, full_name, status").eq("id", studentId).eq("role", "student").maybeSingle(),
    supabase
      .from("class_members")
      .select("class_id, section_id, roll_number, sections!inner(name, classes!inner(name))")
      .eq("student_id", studentId)
      .is("ended_at", null)
      .maybeSingle(),
  ]);
  if (profile.error || member.error) throw new Error("Could not read the student");
  if (!profile.data || profile.data.status === "deactivated") return null;
  return {
    id: profile.data.id,
    name: profile.data.full_name,
    placement: member.data
      ? {
          classId: member.data.class_id,
          sectionId: member.data.section_id,
          rollNumber: member.data.roll_number,
          label: `${member.data.sections.classes.name}-${member.data.sections.name}`,
        }
      : null,
  };
}

/** The assignments that can reach one student: their own, and those on the classes they could be in. */
export async function getStudentAssignments(studentId: string, classIds: readonly string[]): Promise<NamedAssignment[]> {
  const supabase = await createClient();
  const [classLevel, direct] = await Promise.all([
    classIds.length > 0
      ? supabase
          .from("teacher_assignments")
          .select(assignmentColumns)
          .in("class_id", [...classIds])
          .is("ended_at", null)
          .returns<AssignmentResult[]>()
      : Promise.resolve({ data: [] as AssignmentResult[], error: null }),
    supabase
      .from("teacher_assignments")
      .select(assignmentColumns)
      .eq("student_id", studentId)
      .is("ended_at", null)
      .returns<AssignmentResult[]>(),
  ]);
  return [...ok(classLevel), ...ok(direct)].map(toAssignment);
}

/** What an assignment page needs to name its target, taken from the database and not from the link. */
export async function getAssignTarget(input: { classId: string | null; sectionId: string | null; studentId: string | null }) {
  const supabase = await createClient();
  if (input.studentId) {
    const student = await getStudent(input.studentId);
    return student ? { target: "student" as const, label: student.name, ids: { studentId: student.id } } : null;
  }
  if (input.sectionId) {
    const { data, error } = await supabase
      .from("sections")
      .select("id, name, class_id, classes!inner(name)")
      .eq("id", input.sectionId)
      .maybeSingle();
    if (error) throw new Error("Could not read the section");
    return data
      ? {
          target: "section" as const,
          label: `${data.classes.name}-${data.name}`,
          ids: { classId: data.class_id, sectionId: data.id },
        }
      : null;
  }
  if (input.classId) {
    const { data, error } = await supabase.from("classes").select("id, name").eq("id", input.classId).maybeSingle();
    if (error) throw new Error("Could not read the class");
    return data ? { target: "class" as const, label: data.name, ids: { classId: data.id } } : null;
  }
  return null;
}

// Assignments ------------------------------------------------------------------------------------

export async function getAssignment(assignmentId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teacher_assignments")
    .select(
      `${assignmentColumns}, klass:classes(name), section:sections(name), ` +
        "student:profiles!teacher_assignments_student_id_fkey(full_name)",
    )
    .eq("id", assignmentId)
    .maybeSingle<
      AssignmentResult & {
        klass: { name: string } | null;
        section: { name: string } | null;
        student: { full_name: string } | null;
      }
    >();
  if (error) throw new Error("Could not read the assignment");
  if (!data || data.ended_at) return null;
  const target = data.student
    ? data.student.full_name
    : data.section
      ? `${data.klass?.name}-${data.section.name}`
      : (data.klass?.name ?? "the class");
  return { ...toAssignment(data), target };
}

// Open homework ----------------------------------------------------------------------------------

export type OpenWork = { homeworkId: string; studentId: string; teacherId: string; title: string };

/**
 * Homework whose latest version has no published result, or has no version yet: the same meaning as
 * `private.is_open_work`. The filters narrow it. Used only to show a count, so the database stays
 * the one that decides what moves.
 */
export async function listOpenWork(filter: {
  studentId?: string;
  subjectId?: string;
  teacherId?: string;
}): Promise<OpenWork[]> {
  const supabase = await createClient();
  let query = supabase
    .from("homework_recipients")
    .select("homework_id, student_id, teacher_id, homework!inner(title, subject_id)");
  if (filter.studentId) query = query.eq("student_id", filter.studentId);
  if (filter.teacherId) query = query.eq("teacher_id", filter.teacherId);
  if (filter.subjectId) query = query.eq("homework.subject_id", filter.subjectId);
  const recipients = ok(await query);
  if (recipients.length === 0) return [];
  const homeworkIds = [...new Set(recipients.map((r) => r.homework_id))];
  let submissions = supabase
    .from("submissions")
    .select("homework_id, student_id, version, status")
    .in("homework_id", homeworkIds);
  if (filter.studentId) submissions = submissions.eq("student_id", filter.studentId);
  const latest = latestVersions(ok(await submissions));
  return recipients
    .filter((r) => latest.get(`${r.homework_id}:${r.student_id}`)?.status !== "evaluated")
    .map((r) => ({
      homeworkId: r.homework_id,
      studentId: r.student_id,
      teacherId: r.teacher_id,
      title: r.homework.title,
    }));
}

// Needs a teacher --------------------------------------------------------------------------------

export async function listNeedsTeacher(): Promise<NeedsTeacherGroup[]> {
  const supabase = await createClient();
  const [rows, places] = await Promise.all([supabase.rpc("needs_teacher"), currentPlacements(supabase)]);
  const needs = ok(rows);
  if (needs.length === 0) return [];
  const homeworkIds = [...new Set(needs.map((r) => r.homework_id))];
  const wanted = new Set(needs.map((r) => `${r.homework_id}:${r.student_id}`));
  const submissions = ok(
    await supabase
      .from("submissions")
      .select("homework_id, student_id, version, status, submitted_at")
      .in("homework_id", homeworkIds),
  );
  const submittedAt = new Map<string, string>();
  for (const [key, row] of latestVersions(submissions.filter((s) => wanted.has(`${s.homework_id}:${s.student_id}`)))) {
    if (row.status === "submitted" && row.submitted_at) submittedAt.set(key, row.submitted_at);
  }
  return groupNeedsTeacher(needs, {
    placeLabels: new Map([...places].map(([studentId, place]) => [studentId, place.label])),
    submittedAt,
  });
}

export type GiveOptions = {
  group: NeedsTeacherGroup;
  /** Active teachers who teach at least one of the waiting students this subject now, with how many. */
  teachers: { id: string; name: string; teaches: number }[];
};

/** For "give homework": the students still waiting on one homework, and who could take them. */
export async function getGiveOptions(homeworkId: string): Promise<GiveOptions | null> {
  const group = (await listNeedsTeacher()).find((g) => g.homeworkId === homeworkId);
  if (!group) return null;
  const supabase = await createClient();
  const [assignments, places, teachers] = await Promise.all([
    supabase
      .from("teacher_assignments")
      .select(assignmentColumns)
      .eq("subject_id", group.subjectId)
      .is("ended_at", null)
      .returns<AssignmentResult[]>(),
    currentPlacements(supabase),
    listActiveTeachers(),
  ]);
  const rows = ok(assignments).map(toAssignment);
  const active = new Set(teachers.map((t) => t.id));
  const counts = new Map<string, number>();
  for (const student of group.students) {
    const place = places.get(student.studentId);
    const who = teachersFor({
      assignments: rows,
      studentId: student.studentId,
      subjectId: group.subjectId,
      placement: place ? { classId: place.classId, sectionId: place.sectionId } : null,
      activeTeachers: active,
    });
    for (const id of who) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return {
    group,
    teachers: teachers.filter((t) => counts.has(t.id)).map((t) => ({ ...t, teaches: counts.get(t.id)! })),
  };
}
