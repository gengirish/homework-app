import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

const sendMessage = vi.fn();
vi.mock("../actions", () => ({ sendMessage }));
vi.mock("@/features/files/actions", () => ({ sendAttachment: vi.fn(), requestUpload: vi.fn(), openFile: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

const { Composer } = await import("./composer");

const GROUP = "11111111-1111-4111-8111-111111111111";
let n = 0;

beforeEach(() => {
  sendMessage.mockReset();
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
