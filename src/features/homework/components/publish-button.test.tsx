import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

const { publishHomework, router } = vi.hoisted(() => ({
  publishHomework: vi.fn(),
  router: { push: vi.fn(), refresh: vi.fn() },
}));
vi.mock("../actions", () => ({ publishHomework }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { PublishButton } from "./publish-button";

const homeworkId = "00000000-0000-4000-8000-000000000070";

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

test("the count is in the button", () => {
  render(<PublishButton homeworkId={homeworkId} count={32} />);
  expect(screen.getByRole("button", { name: "Publish for 32 students" })).toBeTruthy();
});

test("a double click publishes once, and only the id goes to the list", async () => {
  publishHomework.mockResolvedValue({ ok: true, data: { count: 32 } });
  render(<PublishButton homeworkId={homeworkId} count={32} />);
  const button = screen.getByRole("button", { name: "Publish for 32 students" });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(router.push).toHaveBeenCalledWith(`/teacher/homework?published=${homeworkId}`));
  expect(publishHomework).toHaveBeenCalledTimes(1);
  expect((publishHomework.mock.calls[0][0] as FormData).get("homeworkId")).toBe(homeworkId);
  // Still off after it worked, so a late tap cannot send again.
  fireEvent.click(screen.getByRole("button", { name: "Publishing" }));
  expect(publishHomework).toHaveBeenCalledTimes(1);
});

test("already published goes to the published page, with no error", async () => {
  publishHomework.mockResolvedValue({ ok: true, data: { count: null } });
  render(<PublishButton homeworkId={homeworkId} count={1} />);
  fireEvent.click(screen.getByRole("button", { name: "Publish for 1 student" }));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith(`/teacher/homework/${homeworkId}`));
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a refusal says nothing was sent, and the button works again", async () => {
  publishHomework.mockResolvedValue({ ok: false, message: t("teacher.homework_create.deadline_past") });
  render(<PublishButton homeworkId={homeworkId} count={32} />);
  fireEvent.click(screen.getByRole("button", { name: "Publish for 32 students" }));
  await screen.findByText(t("teacher.homework_create.deadline_past"));
  expect(screen.getByText("Not published. Nothing was sent to students.")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Publish for 32 students" }) as HTMLButtonElement).disabled).toBe(false);
  expect(router.push).not.toHaveBeenCalled();
});

test("no connection gives the connection text", async () => {
  publishHomework.mockRejectedValue(new TypeError("Failed to fetch"));
  render(<PublishButton homeworkId={homeworkId} count={32} />);
  fireEvent.click(screen.getByRole("button", { name: "Publish for 32 students" }));
  await screen.findByText(t("common.error_offline"));
});
