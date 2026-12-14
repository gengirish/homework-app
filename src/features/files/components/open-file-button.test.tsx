import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

const openFile = vi.fn();
vi.mock("../actions", () => ({ openFile }));

const { OpenFileButton } = await import("./open-file-button");

const file = { kind: "homework_pdf", id: "00000000-0000-4000-8000-0000000000c1" } as const;
let popup: { opener: unknown; location: { href: string }; close: ReturnType<typeof vi.fn> };

beforeEach(() => {
  vi.clearAllMocks();
  popup = { opener: "the page", location: { href: "" }, close: vi.fn() };
  vi.spyOn(window, "open").mockImplementation(() => popup as unknown as Window);
});
afterEach(cleanup);

test("opens the blank window in the tap, cuts its opener, then sends it to the link", async () => {
  openFile.mockResolvedValue({ ok: true, data: { url: "https://x.example.com/signed" } });
  render(<OpenFileButton file={file}>Open the homework</OpenFileButton>);
  fireEvent.click(screen.getByRole("button", { name: "Open the homework" }));
  expect(window.open).toHaveBeenCalledWith("about:blank", "_blank");
  expect(popup.opener).toBeNull();
  await waitFor(() => expect(popup.location.href).toBe("https://x.example.com/signed"));
  expect(openFile).toHaveBeenCalledWith(file);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("each tap asks for a new link", async () => {
  openFile.mockResolvedValue({ ok: true, data: { url: "https://x.example.com/signed" } });
  render(<OpenFileButton file={file}>Open</OpenFileButton>);
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(openFile).toHaveBeenCalledTimes(2));
});

test("on failure the window is closed and a message says so", async () => {
  openFile.mockResolvedValue({ ok: false, message: "This is not available." });
  render(<OpenFileButton file={file}>Open</OpenFileButton>);
  fireEvent.click(screen.getByRole("button"));
  expect((await screen.findByRole("alert")).textContent).toContain(t("student.homework.pdf_error"));
  expect(popup.close).toHaveBeenCalled();
});

test("a thrown error is the same failure, with the caller's own text", async () => {
  openFile.mockRejectedValue(new Error("network"));
  render(<OpenFileButton file={file} errorText="Try again.">Open</OpenFileButton>);
  fireEvent.click(screen.getByRole("button"));
  expect((await screen.findByRole("alert")).textContent).toContain("Try again.");
  expect(popup.close).toHaveBeenCalled();
});

test("shows a busy state while it waits", async () => {
  let release: (value: unknown) => void = () => {};
  openFile.mockReturnValue(new Promise((resolve) => (release = resolve)));
  render(<OpenFileButton file={file}>Open</OpenFileButton>);
  fireEvent.click(screen.getByRole("button"));
  const button = screen.getByRole("button");
  expect((button as HTMLButtonElement).disabled).toBe(true);
  expect(button.getAttribute("aria-busy")).toBe("true");
  release({ ok: false, message: "x" });
  await waitFor(() => expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(false));
});

test("if the window was blocked, it goes there in the same tab", async () => {
  vi.spyOn(window, "open").mockImplementation(() => null);
  const assign = vi.fn();
  const original = window.location;
  Object.defineProperty(window, "location", { value: { ...original, assign }, configurable: true });
  openFile.mockResolvedValue({ ok: true, data: { url: "https://x.example.com/signed" } });
  render(<OpenFileButton file={file}>Open</OpenFileButton>);
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(assign).toHaveBeenCalledWith("https://x.example.com/signed"));
  Object.defineProperty(window, "location", { value: original, configurable: true });
});
