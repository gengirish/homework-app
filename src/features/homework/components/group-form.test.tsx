import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

vi.mock("../actions", () => ({ createGroup: vi.fn(), updateGroup: vi.fn(), archiveGroup: vi.fn() }));

import { GroupForm } from "./group-form";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const maths = id(100);
const science = id(101);
const place = { classId: id(11), className: "Class 8", sectionId: id(21), sectionName: "B", roll: 3 };
const people = [
  { id: id(1), name: "Riya Nair", places: [place], subjectIds: [maths] },
  { id: id(2), name: "Aarav Mehta", places: [place], subjectIds: [maths, science] },
];
const subjects = [
  { id: maths, name: "Maths" },
  { id: science, name: "Science" },
];
const sent = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLInputElement>('input[name="studentIds[]"]')].map((input) => input.value);

afterEach(cleanup);

test("a student who no longer fits the subject is dropped, and never sent", () => {
  const { container } = render(<GroupForm people={people} subjects={subjects} startSubjectId={maths} />);
  fireEvent.click(screen.getByLabelText("Riya Nair (Class 8-B, roll 3)"));
  fireEvent.click(screen.getByLabelText("Aarav Mehta (Class 8-B, roll 3)"));
  expect(sent(container)).toEqual([id(1), id(2)]);
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: science } });
  expect(screen.queryByLabelText("Riya Nair (Class 8-B, roll 3)")).toBeNull();
  expect(sent(container)).toEqual([id(2)]);
});

test("editing keeps the subject fixed and offers removing the group", () => {
  const group = { id: id(50), name: "Revision A", subjectId: maths, memberIds: [id(1), id(9)] };
  const { container } = render(<GroupForm people={people} subjects={subjects} group={group} />);
  expect(screen.queryByLabelText("Subject")).toBeNull();
  expect(screen.getByRole("button", { name: "Remove group" })).toBeTruthy();
  // A member who is not shown (for example a paused student) stays in the group.
  expect(sent(container)).toEqual([id(1), id(9)]);
  expect((screen.getByLabelText("Group name") as HTMLInputElement).value).toBe("Revision A");
});
