import { describe, expect, test } from "vitest";

import { buildChoices, keepFitting, personLabel, type Person, type TeachingContext } from "./choices";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const maths = id(100);
const science = id(101);
const place = (section: 21 | 22, roll: number | null = null) => ({
  classId: id(11),
  className: "Class 1",
  sectionId: id(section),
  sectionName: section === 21 ? "A" : "B",
  roll,
});
const person = (n: number, name: string, subjectIds: string[], places = [place(21, n)]): Person => ({
  id: id(n),
  name,
  subjectIds,
  places,
});

const context: TeachingContext = {
  subjects: [
    { id: maths, name: "Maths" },
    { id: science, name: "Science" },
  ],
  people: [
    person(1, "Riya Nair", [maths], [place(22, 12)]),
    person(2, "Aarav Mehta", [maths, science], [place(21, 1)]),
    // Sits in the class, but this teacher does not teach them Maths.
    person(3, "Kabir Singh", [science], [place(21, 15)]),
    // In two sections at once: counted once for the class, and once in each section.
    person(4, "Diya Patel", [maths], [place(21, 7), place(22, 9)]),
  ],
  groups: [
    { id: id(50), name: "Revision A", subjectId: maths, memberIds: [id(1), id(2), id(3), id(99)] },
    { id: id(51), name: "Science club", subjectId: science, memberIds: [id(3)] },
  ],
};

describe("choices for a subject", () => {
  const choices = buildChoices(context, maths);

  test("a student who sits in the class but is not taught the subject is left out and not counted", () => {
    expect(choices.students.map((o) => o.label)).toEqual([
      "Aarav Mehta (Class 1-A, roll 1)",
      "Diya Patel (Class 1-A, roll 7)",
      "Riya Nair (Class 1-B, roll 12)",
    ]);
    expect(choices.classes.map((o) => o.label)).toEqual(["Class 1, all sections (3 students)"]);
  });

  test("someone in two sections counts once for the class and once for each section", () => {
    expect(choices.sections.map((o) => o.label)).toEqual(["Class 1-A (2 students)", "Class 1-B (2 students)"]);
  });

  test("a group counts only the members who are taught this subject", () => {
    expect(choices.groups).toEqual([{ value: `group:${id(50)}`, label: "Revision A (2 students)" }]);
  });

  test("the values are the ones the contract reads", () => {
    expect(choices.classes[0].value).toBe(`class:${id(11)}`);
    expect(choices.sections[0].value).toBe(`section:${id(11)}:${id(21)}`);
    expect(choices.students[0].value).toBe(`student:${id(2)}`);
  });

  test("a subject nobody is taught gives nothing to choose", () => {
    expect(buildChoices(context, id(102))).toEqual({ classes: [], sections: [], groups: [], students: [] });
  });

  test("a single student reads as singular", () => {
    expect(buildChoices(context, science).groups[0].label).toBe("Science club (1 student)");
  });
});

describe("a student with no class", () => {
  test("is named without a place", () => {
    expect(personLabel(person(5, "Sana Khan", [maths], []))).toBe("Sana Khan");
  });
});

describe("changing the subject", () => {
  const picked = [`class:${id(11)}`, `student:${id(1)}`, `group:${id(50)}`, `student:${id(3)}`];

  test("drops what no longer fits and counts it", () => {
    const result = keepFitting(picked, buildChoices(context, science));
    // Class 1 fits both subjects; Riya and the Maths group do not fit Science.
    expect(result.kept).toEqual([`class:${id(11)}`, `student:${id(3)}`]);
    expect(result.removed).toBe(2);
  });

  test("keeps everything when the subject is the same", () => {
    const same = picked.slice(0, 3);
    expect(keepFitting(same, buildChoices(context, maths))).toEqual({ kept: same, removed: 0 });
  });
});
