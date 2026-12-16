import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { ChatMessageRow } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";

const replace = vi.fn();
const refresh = vi.fn();
const router = { replace, refresh };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../actions", () => ({ sendMessage: vi.fn() }));
vi.mock("@/features/files/actions", () => ({ sendAttachment: vi.fn(), requestUpload: vi.fn(), openFile: vi.fn() }));

// The channel: the test pulls the handlers the screen registered and calls them.
type Handler = (message: unknown) => void;
const handlers: Record<string, Handler> = {};
let onStatus: (status: string) => void = () => {};
const channel = {
  on(_type: string, filter: { event: string }, handler: Handler) {
    handlers[filter.event] = handler;
    return channel;
  },
  subscribe(callback: (status: string) => void) {
    onStatus = callback;
    return channel;
  },
};
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    realtime: { setAuth: async () => {} },
    channel: () => channel,
    removeChannel: async () => {},
  }),
}));

const readMessages = vi.fn();
const markRead = vi.fn();
vi.mock("../api", () => ({ readMessages, markRead }));

const { ChatView, LEAVE_MS } = await import("./chat-view");

const GROUP = { id: "g1", name: "Year 10 A Maths", subject: "Maths", className: "Year 10 A", members: 18 };

const row = (id: string, at: string, extra: Partial<ChatMessageRow> = {}): ChatMessageRow => ({
  id,
  created_at: at,
  sender_id: "s1",
  sender_name: "Anil Kumar",
  sender_label: "Teacher",
  is_mine: false,
  body: `body ${id}`,
  attachment_mime: null,
  attachment_size: null,
  is_hidden: false,
  ...extra,
});

const first = [row("a", "2026-12-16T10:00:00+00:00"), row("b", "2026-12-16T10:01:00+00:00")];

beforeEach(() => {
  replace.mockReset();
  refresh.mockReset();
  readMessages.mockReset();
  markRead.mockReset();
  readMessages.mockResolvedValue({ ok: true, data: [] });
  markRead.mockResolvedValue({ ok: true, data: undefined });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const joined = async () => {
  await waitFor(() => expect(handlers.message_created).toBeDefined());
};

test("shows the messages with sender name and label, and marks the newest read", async () => {
  render(<ChatView group={GROUP} initial={first} />);
  expect(screen.getByText("body a")).toBeTruthy();
  expect(screen.getAllByText("Anil Kumar").length).toBe(2);
  expect(screen.getAllByText(/Teacher/).length).toBeGreaterThan(0);
  await waitFor(() => expect(markRead).toHaveBeenCalledWith("g1", "b"));
});

test("on message_created it reads after the newest time held and merges without doubling (R5.7)", async () => {
  render(<ChatView group={GROUP} initial={first} />);
  await joined();
  readMessages.mockResolvedValueOnce({
    ok: true,
    data: [row("b", "2026-12-16T10:01:00+00:00"), row("c", "2026-12-16T10:02:00+00:00")],
  });
  act(() => handlers.message_created({ payload: { message_id: "c" } }));
  await screen.findByText("body c");
  expect(readMessages).toHaveBeenCalledWith({ groupId: "g1", after: "2026-12-16T10:01:00+00:00", limit: 100 });
  expect(screen.getAllByText("body b").length).toBe(1);
  await waitFor(() => expect(markRead).toHaveBeenCalledWith("g1", "c"));
});

test("on message_hidden it drops the text and shows Removed by admin with the sender kept (R6.10)", async () => {
  render(<ChatView group={GROUP} initial={first} />);
  await joined();
  act(() => handlers.message_hidden({ payload: { message_id: "a" } }));
  expect(screen.queryByText("body a")).toBeNull();
  expect(screen.getByText(t("chat.message.removed"))).toBeTruthy();
  expect(screen.getAllByText("Anil Kumar").length).toBe(2);
  expect(readMessages).not.toHaveBeenCalledWith(expect.objectContaining({ after: expect.anything() }));
});

test("a hidden message from the database shows no text or file", () => {
  const hidden = row("h", "2026-12-16T10:00:00+00:00", { is_hidden: true, body: null });
  render(<ChatView group={GROUP} initial={[hidden]} />);
  expect(screen.getByText(t("chat.message.removed"))).toBeTruthy();
});

test("a full read when the channel joins, so a missed broadcast is caught", async () => {
  render(<ChatView group={GROUP} initial={first} />);
  await joined();
  readMessages.mockResolvedValue({ ok: true, data: [row("a", "2026-12-16T10:00:00+00:00", { is_hidden: true, body: null })] });
  act(() => onStatus("SUBSCRIBED"));
  await waitFor(() => expect(screen.queryByText("body a")).toBeNull());
  expect(screen.getByText(t("chat.message.removed"))).toBeTruthy();
});

test("a full read reaches older messages too, so a hide missed on one of them is caught (rule 6)", async () => {
  const at = (i: number) => new Date(Date.UTC(2026, 11, 16, 8, 0, i)).toISOString();
  const all = Array.from({ length: 150 }, (_, i) => row(`m${i}`, at(i)));
  render(<ChatView group={GROUP} initial={all} />);
  await joined();
  readMessages.mockImplementation(async (args: { after?: string; before?: string | null }) => {
    if (args.after) return { ok: true, data: [] };
    if (!args.before) return { ok: true, data: all.slice(50) };
    if (args.before === at(50)) return { ok: true, data: all.slice(0, 50).map((m) => (m.id === "m10" ? { ...m, is_hidden: true, body: null } : m)) };
    return { ok: true, data: [] };
  });
  expect(screen.getByText("body m10")).toBeTruthy();
  act(() => onStatus("SUBSCRIBED"));
  await waitFor(() => expect(screen.queryByText("body m10")).toBeNull());
  expect(readMessages).toHaveBeenCalledWith({ groupId: "g1", before: at(50), limit: 100 });
});

test("not_found shows the message and goes back to My groups (rule 8, R5.20)", async () => {
  render(<ChatView group={GROUP} initial={first} />);
  await joined();
  readMessages.mockResolvedValue({ ok: false, kind: "not_found" });
  act(() => handlers.message_created({ payload: { message_id: "c" } }));
  await screen.findByText(t("chat.err.not_found"));
  expect(screen.queryByText("body a")).toBeNull();
  expect(replace).not.toHaveBeenCalled();
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/chat?gone=1"), { timeout: LEAVE_MS + 2000 });
});

test("an offline read keeps what is shown and says so", async () => {
  render(<ChatView group={GROUP} initial={first} />);
  await joined();
  readMessages.mockResolvedValue({ ok: false, kind: "offline" });
  act(() => handlers.message_created({ payload: { message_id: "c" } }));
  await screen.findByText(t("chat.err.offline"));
  expect(screen.getByText("body a")).toBeTruthy();
});

test("Show earlier pages through p_before with the oldest time held", async () => {
  const many = Array.from({ length: 30 }, (_, i) => row(`m${i}`, `2026-12-16T10:${String(i).padStart(2, "0")}:00+00:00`));
  render(<ChatView group={GROUP} initial={many} />);
  await joined();
  readMessages.mockResolvedValueOnce({ ok: true, data: [row("old", "2026-12-15T09:00:00+00:00")] });
  act(() => screen.getByRole("button", { name: t("chat.load_older") }).click());
  await screen.findByText("body old");
  expect(readMessages).toHaveBeenCalledWith({ groupId: "g1", before: "2026-12-16T10:00:00+00:00", limit: 30 });
  expect(screen.queryByRole("button", { name: t("chat.load_older") })).toBeNull();
});

test("shows an empty group with its words", () => {
  render(<ChatView group={GROUP} initial={[]} />);
  expect(screen.getByText(t("chat.empty.title"))).toBeTruthy();
});
