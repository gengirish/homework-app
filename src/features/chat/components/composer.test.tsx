import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

const sendMessage = vi.fn();
vi.mock("../actions", () => ({ sendMessage }));
const sendAttachment = vi.fn();
vi.mock("@/features/files/actions", () => ({ sendAttachment, requestUpload: vi.fn(), openFile: vi.fn() }));
const uploadPrepared = vi.fn();
const prepareFile = vi.fn();
vi.mock("../upload", () => ({ uploadPrepared, prepareFile }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

const { Composer } = await import("./composer");

const GROUP = "11111111-1111-4111-8111-111111111111";
let n = 0;

beforeEach(() => {
  sendMessage.mockReset();
  sendAttachment.mockReset();
  uploadPrepared.mockReset();
  prepareFile.mockReset();
  n = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(() => `00000000-0000-4000-8000-00000000000${++n}`);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const box = () => screen.getByLabelText(t("chat.composer.placeholder"));
const sendButton = () => screen.getByRole("button", { name: t("chat.composer.send") });

test("a retry sends the same client id, and the next message gets a new one (MC52)", async () => {
  sendMessage.mockResolvedValueOnce({ ok: false, message: t("chat.composer.err_send_failed") });
  sendMessage.mockResolvedValueOnce({ ok: true, data: { id: "m1", created_at: "2026-12-16T10:00:00Z" } });
  sendMessage.mockResolvedValueOnce({ ok: true, data: { id: "m2", created_at: "2026-12-16T10:01:00Z" } });
  const onSent = vi.fn();
  render(<Composer groupId={GROUP} onSent={onSent} />);

  fireEvent.change(box(), { target: { value: "Hello" } });
  fireEvent.click(sendButton());
  // The failed send stays in the composer, with its text and a way to try again.
  expect(await screen.findByText(t("chat.composer.err_send_failed"))).toBeTruthy();
  expect((box() as HTMLTextAreaElement).value).toBe("Hello");

  fireEvent.click(screen.getByRole("button", { name: t("chat.composer.retry") }));
  await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));
  expect(sendMessage.mock.calls[0][0].clientId).toBe(sendMessage.mock.calls[1][0].clientId);
  expect(sendMessage.mock.calls[1][0]).toMatchObject({ groupId: GROUP, body: "Hello" });
  expect((box() as HTMLTextAreaElement).value).toBe("");

  fireEvent.change(box(), { target: { value: "Again" } });
  fireEvent.click(sendButton());
  await waitFor(() => expect(onSent).toHaveBeenCalledTimes(2));
  expect(sendMessage.mock.calls[2][0].clientId).not.toBe(sendMessage.mock.calls[0][0].clientId);
});

test("a send that never reaches the server is kept for a retry", async () => {
  sendMessage.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  render(<Composer groupId={GROUP} onSent={vi.fn()} />);
  fireEvent.change(box(), { target: { value: "Hello" } });
  fireEvent.click(sendButton());
  expect(await screen.findByText(t("chat.composer.err_send_failed"))).toBeTruthy();
  expect((box() as HTMLTextAreaElement).value).toBe("Hello");
  expect(screen.getByRole("button", { name: t("chat.composer.retry") })).toBeTruthy();
});

test("a message over 2,000 characters cannot be sent and says why", () => {
  render(<Composer groupId={GROUP} onSent={vi.fn()} />);
  fireEvent.change(box(), { target: { value: "x".repeat(2001) } });
  expect((sendButton() as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText(new RegExp(t("chat.composer.err_too_long").slice(0, 20)))).toBeTruthy();
  expect(sendMessage).not.toHaveBeenCalled();
});

test("Enter sends and Shift+Enter does not", async () => {
  sendMessage.mockResolvedValue({ ok: true, data: { id: "m1", created_at: "2026-12-16T10:00:00Z" } });
  render(<Composer groupId={GROUP} onSent={vi.fn()} />);
  fireEvent.change(box(), { target: { value: "Hi" } });
  fireEvent.keyDown(box(), { key: "Enter", shiftKey: true });
  expect(sendMessage).not.toHaveBeenCalled();
  fireEvent.keyDown(box(), { key: "Enter" });
  await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(1));
});

test("an empty box does not send", () => {
  render(<Composer groupId={GROUP} onSent={vi.fn()} />);
  expect((sendButton() as HTMLButtonElement).disabled).toBe(true);
});

/** Picks a PDF and waits until it is attached. */
async function attach() {
  prepareFile.mockResolvedValue({
    ok: true,
    data: { blob: new Blob(["%PDF-"], { type: "application/pdf" }), mime: "application/pdf", converted: false },
  });
  fireEvent.change(screen.getByTestId("file-input"), {
    target: { files: [new File(["%PDF-"], "notes.pdf", { type: "application/pdf" })] },
  });
  await screen.findByRole("button", { name: t("file.remove_selected") });
}

test("an upload shows its progress and Stop sending, and Stop returns to idle with the file kept", async () => {
  let progress: (p: number) => void = () => {};
  uploadPrepared.mockImplementation(
    ({ signal, onProgress }: { signal: AbortSignal; onProgress: (p: number) => void }) => {
      progress = onProgress;
      return new Promise((resolve) =>
        signal.addEventListener("abort", () => resolve({ ok: false, message: "stopped", cancelled: true })),
      );
    },
  );
  render(<Composer groupId={GROUP} onSent={vi.fn()} />);
  await attach();
  fireEvent.click(sendButton());

  const bar = await screen.findByRole("progressbar");
  expect(bar.getAttribute("aria-label")).toBe(t("file.uploading", { file_name: "notes.pdf", percent: 0 }));
  act(() => progress(60));
  expect((bar as HTMLProgressElement).value).toBe(60);
  expect(bar.getAttribute("aria-label")).toBe(t("file.uploading", { file_name: "notes.pdf", percent: 60 }));
  // The spoken text moves in steps of 25.
  expect(screen.getByRole("status").textContent).toBe(t("file.uploading", { file_name: "notes.pdf", percent: 50 }));

  fireEvent.click(screen.getByRole("button", { name: t("file.upload_cancel") }));
  expect(await screen.findByText(t("file.upload_cancelled"))).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByRole("button", { name: t("file.remove_selected") })).toBeTruthy();
  expect(uploadPrepared.mock.calls[0][0].signal.aborted).toBe(true);
  expect(sendAttachment).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: t("file.retry") })).toBeTruthy();
});

test("Stop sending is gone while the message is being sent", async () => {
  uploadPrepared.mockResolvedValue({ ok: true, data: { path: "g/t.pdf" } });
  let finish: (v: unknown) => void = () => {};
  sendAttachment.mockReturnValue(new Promise((r) => (finish = r)));
  const onSent = vi.fn();
  render(<Composer groupId={GROUP} onSent={onSent} />);
  await attach();
  fireEvent.click(sendButton());

  expect(await screen.findByText(t("chat.composer.sending"))).toBeTruthy();
  expect(screen.queryByRole("button", { name: t("file.upload_cancel") })).toBeNull();
  expect(sendAttachment).toHaveBeenCalledWith(expect.objectContaining({ groupId: GROUP, path: "g/t.pdf" }));

  finish({ ok: true, data: { id: "m1", created_at: "2026-12-16T10:00:00Z" } });
  await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));
});

test("a failed upload shows its text and can be retried", async () => {
  uploadPrepared.mockResolvedValueOnce({ ok: false, message: t("file.err_upload_failed") });
  render(<Composer groupId={GROUP} onSent={vi.fn()} />);
  await attach();
  fireEvent.click(sendButton());
  expect(await screen.findByText(t("file.err_upload_failed"))).toBeTruthy();
  expect(screen.getByRole("button", { name: t("chat.composer.retry") })).toBeTruthy();
});
