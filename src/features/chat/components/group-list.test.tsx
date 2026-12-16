import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { MyGroupRow } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";

const refresh = vi.fn();
const router = { replace: vi.fn(), refresh };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const readMyGroups = vi.fn();
vi.mock("../api", () => ({ readMyGroups }));

const { GroupList } = await import("./group-list");

const group = (id: string, extra: Partial<MyGroupRow> = {}): MyGroupRow => ({
  group_id: id,
  name: `Group ${id}`,
  subject_name: "Maths",
  class_name: "Year 10 A",
  last_message_id: "m1",
  last_sender_name: "Priya Menon",
  last_preview: "Hello there",
  last_message_at: "2026-12-16T10:00:00+00:00",
  unread_count: 0,
  ...extra,
});

beforeEach(() => {
  readMyGroups.mockReset();
  refresh.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("shows 99+ above 99 and the exact number below, with words for a screen reader (R4.2)", () => {
  render(
    <GroupList
      initial={[group("a", { unread_count: 100 }), group("b", { unread_count: 3 }), group("c", { unread_count: 0 })]}
      myName="Riya Sharma"
    />,
  );
  expect(screen.getByText("99+").getAttribute("aria-label")).toBe(t("groups.unread_badge_many"));
  expect(screen.getByText("3").getAttribute("aria-label")).toBe("3 unread");
  expect(document.querySelectorAll(".count-badge").length).toBe(2);
});

test("each row links to its chat and shows the last sender and line", () => {
  render(<GroupList initial={[group("a")]} myName="Riya Sharma" />);
  const link = screen.getByRole("link", { name: /Group a/ });
  expect(link.getAttribute("href")).toBe("/chat/a");
  expect(screen.getByText("Priya Menon: Hello there")).toBeTruthy();
});

test("says so when there are no groups yet", () => {
  render(<GroupList initial={[]} myName="Riya Sharma" />);
  expect(screen.getByText(t("groups.empty.title"))).toBeTruthy();
});

test("a group that is gone from the next read disappears; a new one appears (R4.7)", async () => {
  readMyGroups.mockResolvedValue({ ok: true, data: [group("b")] });
  render(<GroupList initial={[group("a")]} myName="Riya Sharma" />);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await screen.findByText("Group b");
  expect(screen.queryByText("Group a")).toBeNull();
});

test("reads again every 60 seconds", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  readMyGroups.mockResolvedValue({ ok: true, data: [group("a")] });
  render(<GroupList initial={[group("a")]} myName="Riya Sharma" />);
  expect(readMyGroups).not.toHaveBeenCalled();
  await act(async () => {
    vi.advanceTimersByTime(60_000);
  });
  expect(readMyGroups).toHaveBeenCalledTimes(1);
});

test("keeps the list and says so when the read fails offline", async () => {
  readMyGroups.mockResolvedValue({ ok: false, kind: "offline" });
  render(<GroupList initial={[group("a")]} myName="Riya Sharma" />);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await screen.findByText(t("groups.err.offline"));
  expect(screen.getByText("Group a")).toBeTruthy();
});

test("a ended session asks the server where to go", async () => {
  readMyGroups.mockResolvedValue({ ok: false, kind: "session" });
  render(<GroupList initial={[group("a")]} myName="Riya Sharma" />);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await waitFor(() => expect(refresh).toHaveBeenCalled());
});

test("tells a person who was sent back from a group that it is gone", () => {
  render(<GroupList initial={[group("a")]} myName="Riya Sharma" gone />);
  expect(screen.getByText(t("groups.notice.removed"))).toBeTruthy();
});
