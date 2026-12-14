import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

const { saveHomework, uploadFile, router } = vi.hoisted(() => ({
  saveHomework: vi.fn(),
  uploadFile: vi.fn(),
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() },
}));
vi.mock("../actions", () => ({ saveHomework }));
vi.mock("@/features/files/upload", () => ({ uploadFile }));
vi.mock("@/features/files/components/open-file-button", () => ({ OpenFileButton: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import type { TeachingContext } from "../choices";
import { HomeworkForm, type Initial } from "./homework-form";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const maths = id(100);
const science = id(101);
const art = id(102);
const place = { classId: id(11), className: "Class 8", sectionId: id(21), sectionName: "B", roll: 12 };
const context: TeachingContext = {
  subjects: [
    { id: maths, name: "Maths" },
    { id: science, name: "Science" },
    { id: art, name: "Art" },
  ],
  people: [
    { id: id(1), name: "Riya Nair", places: [place], subjectIds: [maths] },
    { id: id(2), name: "Aarav Mehta", places: [place], subjectIds: [maths, science] },
  ],
  groups: [],
};
const limits = { maxFileMb: 10, maxFiles: 5, mimes: ["application/pdf" as const] };
const blank: Initial = {
  homeworkId: null,
  title: "",
  subjectId: maths,
  instructions: "",
  deadlineDate: "",
  deadlineTime: "",
  maxMarks: "",
  targets: [],
  pdfSize: null,
};

const draftId = id(70);
const saved = { ok: true, data: { id: draftId } };
const uploadFailed = { ok: false, message: t("teacher.homework_create.pdf_error_upload") };
const uploadOk = { ok: true, data: { id: draftId, mime: "application/pdf", size: 245760 } };

function show(initial: Initial = blank, mode: "new" | "edit" = "new") {
  render(<HomeworkForm context={context} initial={initial} limits={limits} mode={mode} />);
}
const title = () => screen.getByLabelText("Title") as HTMLInputElement;
const pick = () => {
  const file = new File(["%PDF-1.4"], "worksheet.pdf", { type: "application/pdf" });
  fireEvent.change(screen.getByLabelText(/Worksheet/), { target: { files: [file] } });
  return file;
};
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

test("a failed upload after a good save keeps everything typed, and the second try updates the same draft", async () => {
  saveHomework.mockResolvedValue(saved);
  uploadFile.mockResolvedValueOnce(uploadFailed).mockResolvedValueOnce(uploadOk);
  show();
  fireEvent.change(title(), { target: { value: "Fractions worksheet 3" } });
  fireEvent.change(screen.getByLabelText("Maximum marks"), { target: { value: "20" } });
  const file = pick();

  click("Save as draft");
  await screen.findByText("Your draft is saved, but the PDF was not added.");
  expect(screen.getByText(t("teacher.homework_create.pdf_error_upload"))).toBeTruthy();
  expect(title().value).toBe("Fractions worksheet 3");
  expect((screen.getByLabelText("Maximum marks") as HTMLInputElement).value).toBe("20");
  expect(router.replace).not.toHaveBeenCalled();
  // The first save made the draft: nothing had an id yet.
  expect((saveHomework.mock.calls[0][0] as FormData).get("homeworkId")).toBe("");

  click("Save as draft");
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/teacher/homework/${draftId}/edit?saved=1`));
  expect(saveHomework).toHaveBeenCalledTimes(2);
  expect((saveHomework.mock.calls[1][0] as FormData).get("homeworkId")).toBe(draftId);
  expect(uploadFile).toHaveBeenCalledTimes(2);
  expect(uploadFile).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "homework_pdf", parentId: draftId, file, limits }));
});

test("the PDF itself never goes through the save action", async () => {
  saveHomework.mockResolvedValue(saved);
  uploadFile.mockResolvedValue(uploadOk);
  show();
  fireEvent.change(title(), { target: { value: "A" } });
  pick();
  click("Review and publish");
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/teacher/homework/${draftId}/publish`));
  expect((saveHomework.mock.calls[0][0] as FormData).has("pdf")).toBe(false);
});

test("both buttons are off while the work goes on, and a double click saves once", async () => {
  let finish: (value: unknown) => void = () => {};
  saveHomework.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  show();
  fireEvent.change(title(), { target: { value: "A" } });
  click("Save as draft");
  click("Save as draft");
  click("Review and publish");
  expect(saveHomework).toHaveBeenCalledTimes(1);
  await waitFor(() => expect((screen.getByRole("button", { name: "Save as draft" }) as HTMLButtonElement).disabled).toBe(true));
  expect((screen.getByRole("button", { name: "Review and publish" }) as HTMLButtonElement).disabled).toBe(true);
  finish(saved);
  await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
});

test("a problem in a box shows beside the box and in the list, and the list link moves focus there", async () => {
  const message = t("teacher.homework_create.title_required");
  saveHomework.mockResolvedValue({ ok: false, message: "Check the marked boxes and try again.", fields: { title: message } });
  show();
  click("Save as draft");
  await screen.findByRole("link", { name: message });
  expect(screen.getAllByText(message)).toHaveLength(2);
  expect(title().getAttribute("aria-invalid")).toBe("true");
  fireEvent.click(screen.getByRole("link", { name: message }));
  expect(document.activeElement).toBe(title());
});

test("when the call itself fails, the connection text shows and the form is kept", async () => {
  saveHomework.mockRejectedValue(new TypeError("Failed to fetch"));
  show();
  fireEvent.change(title(), { target: { value: "Keep me" } });
  click("Save as draft");
  await screen.findByText(t("common.error_offline"));
  expect(title().value).toBe("Keep me");
  // And a second try is possible.
  expect((screen.getByRole("button", { name: "Save as draft" }) as HTMLButtonElement).disabled).toBe(false);
});

test("the ticked students are sent, whatever kind of choice they are", async () => {
  saveHomework.mockResolvedValue(saved);
  show();
  fireEvent.change(title(), { target: { value: "A" } });
  fireEvent.click(screen.getByLabelText("Riya Nair (Class 8-B, roll 12)"));
  fireEvent.click(screen.getByLabelText(/Class 8, all sections/));
  click("Save as draft");
  await waitFor(() => expect(saveHomework).toHaveBeenCalled());
  const sent = (saveHomework.mock.calls[0][0] as FormData).getAll("targets[]");
  expect(sent).toEqual([`student:${id(1)}`, `class:${id(11)}`]);
});

test("changing the subject drops choices that no longer fit and says so", async () => {
  show({ ...blank, targets: [`student:${id(1)}`, `student:${id(2)}`] });
  expect((screen.getByLabelText("Riya Nair (Class 8-B, roll 12)") as HTMLInputElement).checked).toBe(true);
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: science } });
  // Riya is not taught Science.
  expect(screen.queryByLabelText("Riya Nair (Class 8-B, roll 12)")).toBeNull();
  expect((screen.getByLabelText("Aarav Mehta (Class 8-B, roll 12)") as HTMLInputElement).checked).toBe(true);
  expect(screen.getByText("1 choice was cleared because it does not fit this subject.")).toBeTruthy();
});

test("editing: Save as draft stays on the page and says so", async () => {
  saveHomework.mockResolvedValue(saved);
  show({ ...blank, homeworkId: draftId, title: "Saved earlier" }, "edit");
  click("Save as draft");
  await screen.findByText(t("teacher.homework_create.draft_saved"));
  expect((saveHomework.mock.calls[0][0] as FormData).get("homeworkId")).toBe(draftId);
  expect(router.refresh).toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
  expect(router.replace).not.toHaveBeenCalled();
});

test("the choices follow the subject, and a subject with no students says so", () => {
  show({ ...blank, subjectId: science });
  expect(screen.queryByLabelText("Riya Nair (Class 8-B, roll 12)")).toBeNull();
  expect(screen.getByLabelText("Aarav Mehta (Class 8-B, roll 12)")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: maths } });
  expect(screen.getByLabelText("Riya Nair (Class 8-B, roll 12)")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: art } });
  expect(screen.getByText(t("teacher.homework_create.target_empty"))).toBeTruthy();
});

test("editing: Review and publish keeps the draft's page behind it, so that Back returns there", async () => {
  saveHomework.mockResolvedValue(saved);
  show({ ...blank, homeworkId: draftId, title: "Saved earlier" }, "edit");
  click("Review and publish");
  await waitFor(() => expect(router.push).toHaveBeenCalledWith(`/teacher/homework/${draftId}/publish`));
  expect(router.replace).not.toHaveBeenCalled();
});
