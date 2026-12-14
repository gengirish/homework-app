import "server-only";

import { createClient } from "@/lib/supabase/server";

import type { GroupInfo, Person, Place, TeachingContext } from "./choices";
import { noCounts, type Counts, type ListRow } from "./tabs";
import type { Names, TargetRow } from "./target-text";

/**
 * Everything the teacher's homework screens read. The database already limits every table to what
 * this teacher may see, so nothing here works out who the teacher teaches: `my_students` says.
 */

type Client = Awaited<ReturnType<typeof createClient>>;

/** Throws a plain error so that error.tsx shows the general text. Never shows the database message. */
function ok<T>(result: { data: T | null; error: unknown }): T {
  if (result.error || result.data === null) throw new Error("Could not read the homework");
  return result.data;
}

/** An address that lists many ids gets too long, so ids go in small batches. */
const BATCH = 100;
async function inBatches<T>(ids: string[], read: (batch: string[]) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let start = 0; start < ids.length; start += BATCH) {
    rows.push(...ok(await read(ids.slice(start, start + BATCH))));
  }
  return rows;
}

const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));

// Who the teacher teaches --------------------------------------------------------------------------

/**
 * The teacher's people, subjects and groups. `extraSubjectId` keeps a draft's own subject in the list
 * even when the teacher has no student for it any more.
 */
export async function getTeachingContext(teacherId: string, extraSubjectId?: string): Promise<TeachingContext> {
  const supabase = await createClient();
  const [pairs, assignments, subjects, classes, sections, groups] = await Promise.all([
    supabase.rpc("my_students"),
    supabase.from("teacher_assignments").select("subject_id").eq("teacher_id", teacherId).is("ended_at", null),
    supabase.from("subjects").select("id, name, archived_at"),
    supabase.from("classes").select("id, name"),
    supabase.from("sections").select("id, name"),
    supabase.from("groups").select("id, name, subject_id").is("archived_at", null),
  ]);

  const taught = new Map<string, string[]>();
  for (const pair of ok(pairs)) taught.set(pair.student_id, [...(taught.get(pair.student_id) ?? []), pair.subject_id]);
  const studentIds = [...taught.keys()];

  const [profiles, memberships] = await Promise.all([
    inBatches(studentIds, (batch) => supabase.from("profiles").select("id, full_name, status").in("id", batch)),
    inBatches(studentIds, (batch) =>
      supabase
        .from("class_members")
        .select("student_id, class_id, section_id, roll_number")
        .in("student_id", batch)
        .is("ended_at", null),
    ),
  ]);

  const className = byId(ok(classes));
  const sectionName = byId(ok(sections));
  const places = new Map<string, Place[]>();
  for (const member of memberships) {
    const klass = className.get(member.class_id);
    const section = sectionName.get(member.section_id);
    if (!klass || !section) continue;
    places.set(member.student_id, [
      ...(places.get(member.student_id) ?? []),
      { classId: klass.id, className: klass.name, sectionId: section.id, sectionName: section.name, roll: member.roll_number },
    ]);
  }

  // Paused students stay out: they cannot be given work or counted.
  const people: Person[] = profiles
    .filter((profile) => profile.status === "active")
    .map((profile) => ({
      id: profile.id,
      name: profile.full_name,
      places: places.get(profile.id) ?? [],
      subjectIds: taught.get(profile.id) ?? [],
    }));

  const groupRows = ok(groups);
  const members = await inBatches(
    groupRows.map((group) => group.id),
    (batch) => supabase.from("group_members").select("group_id, student_id").in("group_id", batch),
  );
  const groupInfo: GroupInfo[] = groupRows.map((group) => ({
    id: group.id,
    name: group.name,
    subjectId: group.subject_id,
    memberIds: members.filter((member) => member.group_id === group.id).map((member) => member.student_id),
  }));

  const wanted = new Set([...taught.values()].flat());
  for (const row of ok(assignments)) wanted.add(row.subject_id);
  for (const group of groupRows) wanted.add(group.subject_id);
  if (extraSubjectId) wanted.add(extraSubjectId);
  const subjectList = ok(subjects)
    .filter((subject) => wanted.has(subject.id) && (!subject.archived_at || subject.id === extraSubjectId))
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return { subjects: subjectList, people, groups: groupInfo };
}

/** Names of classes, sections and the teacher's groups, for saying who a homework went to. */
export async function getTargetNames(supabase?: Client): Promise<Names> {
  const client = supabase ?? (await createClient());
  const [classes, sections, groups] = await Promise.all([
    client.from("classes").select("id, name"),
    client.from("sections").select("id, name, class_id"),
    client.from("groups").select("id, name"),
  ]);
  return {
    classes: new Map(ok(classes).map((row) => [row.id, row.name])),
    sections: new Map(ok(sections).map((row) => [row.id, { name: row.name, classId: row.class_id }])),
    groups: new Map(ok(groups).map((row) => [row.id, row.name])),
  };
}

// The list ---------------------------------------------------------------------------------------

export type ListItem = ListRow & {
  title: string;
  subjectName: string;
  targets: TargetRow[];
};

const toCounts = (row: {
  recipients: number;
  handed_in: number;
  waiting: number;
  late: number;
  is_open: boolean;
}): Counts => ({ recipients: row.recipients, handedIn: row.handed_in, waiting: row.waiting, late: row.late, isOpen: row.is_open });

/** Counts come from the database: the API returns at most 1,000 rows, so rows are never counted here. */
export async function listHomework(): Promise<{ items: ListItem[]; names: Names; hasStudents: boolean }> {
  const supabase = await createClient();
  const [homework, counts, students, names] = await Promise.all([
    supabase
      .from("homework")
      .select(
        "id, title, status, deadline, updated_at, subject:subjects(name), targets:homework_targets(class_id, section_id, group_id, student_id)",
      )
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.rpc("my_homework_counts"),
    supabase.rpc("my_students"),
    getTargetNames(supabase),
  ]);
  const countsById = new Map(ok(counts).map((row) => [row.homework_id, toCounts(row)]));
  const items = ok(homework).map((row) => ({
    id: row.id,
    title: row.title,
    status: row.status,
    deadline: row.deadline,
    updatedAt: row.updated_at,
    subjectName: row.subject?.name ?? "",
    targets: row.targets,
    counts: row.status === "draft" ? null : (countsById.get(row.id) ?? noCounts),
  }));
  return { items, names, hasStudents: ok(students).length > 0 };
}

// One homework -----------------------------------------------------------------------------------

export type HomeworkDetail = {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  instructions: string | null;
  deadline: string | null;
  maxMarks: number | null;
  hasPdf: boolean;
  pdfSize: number | null;
  status: "draft" | "published";
  publishedAt: string | null;
  isAuthor: boolean;
  targets: TargetRow[];
  counts: Counts | null;
};

/** Null when there is no such homework or this teacher may not see it: both look the same. */
export async function getHomework(homeworkId: string, teacherId: string): Promise<HomeworkDetail | null> {
  const supabase = await createClient();
  const [homework, counts] = await Promise.all([
    supabase
      .from("homework")
      .select(
        "id, title, subject_id, instructions, deadline, max_marks, pdf_path, pdf_size, status, published_at, teacher_id, subject:subjects(name), targets:homework_targets(class_id, section_id, group_id, student_id)",
      )
      .eq("id", homeworkId)
      .maybeSingle(),
    supabase.rpc("my_homework_counts"),
  ]);
  if (homework.error) throw new Error("Could not read the homework");
  const row = homework.data;
  if (!row) return null;
  const mine = ok(counts).find((item) => item.homework_id === row.id);
  return {
    id: row.id,
    title: row.title,
    subjectId: row.subject_id,
    subjectName: row.subject?.name ?? "",
    instructions: row.instructions,
    deadline: row.deadline,
    maxMarks: row.max_marks,
    hasPdf: row.pdf_path !== null,
    pdfSize: row.pdf_size,
    status: row.status,
    publishedAt: row.published_at,
    isAuthor: row.teacher_id === teacherId,
    targets: row.targets,
    counts: row.status === "draft" ? null : mine ? toCounts(mine) : noCounts,
  };
}

/** How many students would get a draft. The database counts it, the same way publishing does. Null when not found. */
export async function getAudience(homeworkId: string): Promise<number | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("count_homework_audience", { p_homework_id: homeworkId });
  if (error) {
    if (error.code === "P0001" && error.message.startsWith("not_found")) return null;
    throw new Error("Could not count the students");
  }
  return data;
}

// Groups -----------------------------------------------------------------------------------------

/** One of the teacher's groups, with the members the teacher can see. Null when it is not theirs. */
export async function getGroup(groupId: string): Promise<{ id: string; name: string; subjectId: string; archived: boolean; memberIds: string[] } | null> {
  const supabase = await createClient();
  const [group, members] = await Promise.all([
    supabase.from("groups").select("id, name, subject_id, archived_at").eq("id", groupId).maybeSingle(),
    supabase.from("group_members").select("student_id").eq("group_id", groupId),
  ]);
  if (group.error) throw new Error("Could not read the group");
  if (!group.data) return null;
  return {
    id: group.data.id,
    name: group.data.name,
    subjectId: group.data.subject_id,
    archived: group.data.archived_at !== null,
    memberIds: ok(members).map((member) => member.student_id),
  };
}
