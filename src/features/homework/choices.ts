import { targetValue } from "@/lib/contracts/homework";

/**
 * Who a teacher can give homework to, for one subject. Everything here comes from `my_students`,
 * which is the only truth about who the teacher teaches. The database refuses anyone else anyway.
 */
export type Place = { classId: string; className: string; sectionId: string; sectionName: string; roll: number | null };

/** An active student the teacher teaches at least one subject. `subjectIds` are the ones they teach. */
export type Person = { id: string; name: string; places: Place[]; subjectIds: string[] };

export type GroupInfo = { id: string; name: string; subjectId: string; memberIds: string[] };

export type TeachingContext = {
  subjects: { id: string; name: string }[];
  people: Person[];
  /** The teacher's own groups that are not archived. */
  groups: GroupInfo[];
};

export type Option = { value: string; label: string };

export type Choices = { classes: Option[]; sections: Option[]; groups: Option[]; students: Option[] };

export const studentCount = (n: number) => `${n} ${n === 1 ? "student" : "students"}`;

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export const placeName = (place: Place) => `${place.className}-${place.sectionName}`;

/** "Riya Nair (Class 8-B, roll 12)". Someone in more than one section shows the first. */
export function personLabel(person: Person): string {
  const place = [...person.places].sort((a, b) => placeName(a).localeCompare(placeName(b)))[0];
  if (!place) return person.name;
  return `${person.name} (${placeName(place)}${place.roll === null ? "" : `, roll ${place.roll}`})`;
}

export function peopleFor(people: Person[], subjectId: string): Person[] {
  return people.filter((person) => person.subjectIds.includes(subjectId)).sort(byName);
}

/** Members the teacher teaches this subject now. Anyone who left the teacher is not counted, or mentioned. */
export function groupSize(group: GroupInfo, people: Person[]): number {
  const taught = new Set(peopleFor(people, group.subjectId).map((person) => person.id));
  return group.memberIds.filter((id) => taught.has(id)).length;
}

export function buildChoices(context: TeachingContext, subjectId: string): Choices {
  const people = peopleFor(context.people, subjectId);
  // Sets, so that someone who sits in two sections of one class counts once for that class.
  const inClass = new Map<string, { name: string; ids: Set<string> }>();
  const inSection = new Map<string, { name: string; ids: Set<string> }>();
  for (const person of people) {
    for (const place of person.places) {
      const klass = inClass.get(place.classId) ?? { name: place.className, ids: new Set<string>() };
      klass.ids.add(person.id);
      inClass.set(place.classId, klass);
      const key = `${place.classId}:${place.sectionId}`;
      const section = inSection.get(key) ?? { name: placeName(place), ids: new Set<string>() };
      section.ids.add(person.id);
      inSection.set(key, section);
    }
  }
  const classes = [...inClass.entries()].map(([classId, { name, ids }]) => ({
    name,
    value: targetValue({ class_id: classId, section_id: null, group_id: null, student_id: null }),
    label: `${name}, all sections (${studentCount(ids.size)})`,
  }));
  const sections = [...inSection.entries()].map(([key, { name, ids }]) => ({
    name,
    value: `section:${key}`,
    label: `${name} (${studentCount(ids.size)})`,
  }));
  const groups = context.groups
    .filter((group) => group.subjectId === subjectId)
    .sort(byName)
    .map((group) => ({
      value: `group:${group.id}`,
      label: `${group.name} (${studentCount(groupSize(group, context.people))})`,
    }));
  const option = ({ value, label }: Option): Option => ({ value, label });
  return {
    classes: classes.sort(byName).map(option),
    sections: sections.sort(byName).map(option),
    groups,
    students: people.map((person) => ({ value: `student:${person.id}`, label: personLabel(person) })),
  };
}

export const allValues = (choices: Choices): string[] =>
  [...choices.classes, ...choices.sections, ...choices.groups, ...choices.students].map((option) => option.value);

/** Keeps the choices that still exist after the subject changed, and says how many went. */
export function keepFitting(selected: string[], choices: Choices): { kept: string[]; removed: number } {
  const valid = new Set(allValues(choices));
  const kept = selected.filter((value) => valid.has(value));
  return { kept, removed: selected.length - kept.length };
}
