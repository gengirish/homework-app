import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

const refresh = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, replace }) }));
const uploadFile = vi.fn();
vi.mock("@/features/files/upload", () => ({ uploadFile }));
const submitWork = vi.fn();
vi.mock("../actions", () => ({ submitWork, removeFile: vi.fn() }));
vi.mock("@/features/files/components/open-file-button", () => ({
  OpenFileButton: ({ children }: { children: React.ReactNode }) => <button>{children}</button>,
}));

const { AddFiles } = await import("./add-files");
const { HandInForm } = await import("./hand-in-form");
const { HomeworkView } = await import("./homework-view");

const limits = { maxFileMb: 10, maxFiles: 3, mimes: ["image/jpeg" as const, "application/pdf" as const] };
const png = (name: string) => new File(["x"], name, { type: "image/jpeg" });

beforeEach(() => {
  // Reset, not only cleared: answers a failed test left unused would go to the next one.
  vi.resetAllMocks();
});
afterEach(cleanup);

function choose(...files: File[]) {
  fireEvent.change(screen.getByLabelText(t("student.homework.add_files")), { target: { files } });
}

/** "Try again" is off until every upload and the refresh after it are done. */
async function tryAgain() {
  const button = () => screen.getByRole("button", { name: "Try again" }) as HTMLButtonElement;
  await waitFor(() => expect(button().disabled).toBe(false));
  fireEvent.click(button());
}

test("with no files the hand-in button is off and says why", () => {
  render(
    <AddFiles submissionId="s1" savedCount={0} limits={limits} handInHref="/hand-in">
      <p>list</p>
    </AddFiles>,
  );
  expect((screen.getByRole("button", { name: "Check and hand in" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText(t("student.homework.submit_disabled_no_files"))).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Check and hand in" })).toBeNull();
});

test("with files it is a link to the hand-in page", () => {
  render(
    <AddFiles submissionId="s1" savedCount={2} limits={limits} handInHref="/hand-in">
      <p>list</p>
    </AddFiles>,
  );
  expect(screen.getByRole("link", { name: "Check and hand in" }).getAttribute("href")).toBe("/hand-in");
});

test("while uploading the hand-in link is off, progress is announced, and leaving warns", async () => {
  let finish: (v: unknown) => void = () => {};
  uploadFile.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
  render(
    <AddFiles submissionId="s1" savedCount={1} limits={limits} handInHref="/hand-in">
      <p>list</p>
    </AddFiles>,
  );
  choose(png("a.jpg"));
  await waitFor(() => expect(screen.getByText(t("student.homework.upload_progress", { done: 1, total: 1 }))).toBeTruthy());
  expect(screen.queryByRole("link", { name: "Check and hand in" })).toBeNull();
  expect((screen.getByRole("button", { name: "Check and hand in" }) as HTMLButtonElement).disabled).toBe(true);
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  finish({ ok: true });
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(await screen.findByRole("link", { name: "Check and hand in" })).toBeTruthy();
});

test("beyond the limit nothing is uploaded and the person is told", async () => {
  render(
    <AddFiles submissionId="s1" savedCount={3} limits={limits} handInHref="/hand-in">
      <p>list</p>
    </AddFiles>,
  );
  choose(png("a.jpg"));
  expect(await screen.findByText(t("student.homework.error_too_many_files", { max_count: 3 }))).toBeTruthy();
  expect(uploadFile).not.toHaveBeenCalled();
});

test("one failure shows which file and why, and can be tried again", async () => {
  uploadFile
    .mockResolvedValueOnce({ ok: true })
    .mockResolvedValueOnce({ ok: false, message: "This file is too large." })
    .mockResolvedValueOnce({ ok: true });
  render(
    <AddFiles submissionId="s1" savedCount={0} limits={limits} handInHref="/hand-in">
      <p>list</p>
    </AddFiles>,
  );
  choose(png("a.jpg"), png("b.jpg"), png("c.jpg"));
  expect(await screen.findByText("This file is too large.")).toBeTruthy();
  expect(screen.getByText("b.jpg")).toBeTruthy();
  await waitFor(() => expect(uploadFile).toHaveBeenCalledTimes(3));
  expect(uploadFile.mock.calls.map((c) => c[0].file.name)).toEqual(["a.jpg", "b.jpg", "c.jpg"]);
  uploadFile.mockResolvedValueOnce({ ok: true });
  await tryAgain();
  await waitFor(() => expect(uploadFile).toHaveBeenCalledTimes(4));
});

test("trying again when the limit is already reached says so, and uploads nothing", async () => {
  uploadFile.mockResolvedValueOnce({ ok: false, message: "It stopped." });
  const at = (savedCount: number) => (
    <AddFiles submissionId="s1" savedCount={savedCount} limits={limits} handInHref="/hand-in">
      <p>list</p>
    </AddFiles>
  );
  const { rerender } = render(at(2));
  choose(png("a.jpg"));
  expect(await screen.findByText("It stopped.")).toBeTruthy();
  // Another tab added the last file meanwhile.
  rerender(at(3));
  await tryAgain();
  expect(await screen.findByText(t("student.homework.error_too_many_files", { max_count: 3 }))).toBeTruthy();
  expect(uploadFile).toHaveBeenCalledTimes(1);
});

test("a double click on Yes, hand in sends once", async () => {
  let finish: (v: unknown) => void = () => {};
  submitWork.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
  render(<HandInForm submissionId="s1" pagePath="/page" />);
  const button = screen.getByRole("button", { name: t("student.homework.submit_confirm_yes") });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(submitWork).toHaveBeenCalledTimes(1);
  expect(submitWork).toHaveBeenCalledWith({ submissionId: "s1" });
  finish({ ok: true, data: { alreadyHandedIn: false } });
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/page"));
});

test("already handed in goes to the page like a success", async () => {
  submitWork.mockResolvedValue({ ok: true, data: { alreadyHandedIn: true } });
  render(<HandInForm submissionId="s1" pagePath="/page" />);
  fireEvent.click(screen.getByRole("button", { name: t("student.homework.submit_confirm_yes") }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/page"));
});

test("a failure keeps the files and allows another try, also when the call throws", async () => {
  submitWork.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ok: false, message: "No files." });
  render(<HandInForm submissionId="s1" pagePath="/page" />);
  const button = screen.getByRole("button", { name: t("student.homework.submit_confirm_yes") });
  fireEvent.click(button);
  expect(await screen.findByText(t("student.homework.submit_error"))).toBeTruthy();
  expect((button as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(button);
  expect(await screen.findByText("No files.")).toBeTruthy();
  expect(submitWork).toHaveBeenCalledTimes(2);
  expect(replace).not.toHaveBeenCalled();
});

const locked = {
  kind: "submitted" as const,
  homework: { title: "Fractions", instructions: null, max_marks: 20, subject_name: "Maths" },
  teacherName: null,
  dueAt: "2026-12-11T14:30:00Z",
  overdue: false,
  earlier: [],
  returned: null,
  result: null,
  editable: false,
  hasPdf: false,
  current: {
    id: "s1",
    version: 1,
    status: "submitted" as const,
    dueAt: "2026-12-11T14:30:00Z",
    submittedAt: "2026-12-12T03:40:00Z",
    isLate: true,
    files: [{ id: "f1", label: "Page 1 (photo), 1.1 MB", erased: false }],
  },
};

test("a locked version offers no way to add or remove, and shows the server's time and how late", () => {
  render(<HomeworkView view={locked} homeworkId="h1" limits={null} />);
  expect(screen.queryByLabelText(t("student.homework.add_files"))).toBeNull();
  expect(screen.queryByText(/Remove/)).toBeNull();
  expect(screen.queryByText("Check and hand in")).toBeNull();
  expect(screen.getByText("Late by 13 h 10 min")).toBeTruthy();
  expect(screen.getByText("The time is recorded by the school's server.")).toBeTruthy();
  expect(screen.getAllByText(/12 Dec, 9:10 am IST/).length).toBeGreaterThan(0);
});

test("an erased file shows its note and no open button", () => {
  const view = { ...locked, current: { ...locked.current, files: [{ id: "f1", label: "Page 1 (photo), 1.1 MB", erased: true }] } };
  render(<HomeworkView view={view} homeworkId="h1" limits={null} />);
  expect(screen.getByText(t("student.homework.file_erased"))).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Open/ })).toBeNull();
});
