import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock("@/features/files/actions", () => ({ openFile: vi.fn(), sendAttachment: vi.fn(), requestUpload: vi.fn() }));
const setBadge = vi.fn();
vi.mock("@/features/push", () => ({ setBadge }));

const { readMessages, readPeople, readMyGroups, markRead } = await import("./api");
const { MessageList } = await import("./components/message-list");
const { PeopleList } = await import("./components/people-list");

const GROUP = "11111111-1111-4111-8111-111111111111";
const MESSAGE = "22222222-2222-4222-8222-222222222222";

beforeEach(() => rpc.mockReset());
afterEach(cleanup);

test("a phone or email that a function should never return is dropped, not read or shown (rule 2)", async () => {
  rpc.mockResolvedValue({
    error: null,
    data: [
      {
        id: "a",
        created_at: "2026-12-16T10:00:00+00:00",
        sender_id: "s1",
        sender_name: "Anil Kumar",
        sender_label: "Teacher",
        is_mine: false,
        body: "Hello",
        attachment_mime: null,
        attachment_size: null,
        is_hidden: false,
        phone: "+447700900123",
        email: "anil@example.com",
        login_id: "+447700900123",
      },
    ],
  });
  const result = await readMessages({ groupId: GROUP });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(JSON.stringify(result.data)).not.toMatch(/7700900123|example\.com|phone|email|login/);
  const { container } = render(<MessageList messages={result.data} label="Messages" />);
  expect(container.textContent).not.toMatch(/7700900123|example\.com/);
});

test("people show a name and a label only", async () => {
  rpc.mockResolvedValue({
    error: null,
    data: [
      {
        person_id: "p1",
        display_name: "Anil Kumar",
        label: "Teacher",
        role: "teacher",
        is_me: false,
        phone: "+447700900123",
        email: "anil@example.com",
      },
    ],
  });
  const result = await readPeople(GROUP);
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(Object.keys(result.data[0]).sort()).toEqual(["display_name", "is_me", "label", "person_id", "role"]);
  const { container } = render(<PeopleList people={result.data} />);
  expect(container.textContent).toContain("Anil Kumar");
  expect(container.textContent).not.toMatch(/7700900123|example\.com/);
});

test("the three reads send only the group, the times and the limit", async () => {
  rpc.mockResolvedValue({ error: null, data: [] });
  await readMessages({ groupId: GROUP, before: "2026-12-16T10:00:00+00:00", limit: 30 });
  expect(rpc).toHaveBeenLastCalledWith("group_messages", {
    p_group_id: GROUP,
    p_before: "2026-12-16T10:00:00+00:00",
    p_limit: 30,
  });
  await readMessages({ groupId: GROUP, after: "2026-12-16T10:00:00+00:00" });
  expect(rpc).toHaveBeenLastCalledWith("group_messages", { p_group_id: GROUP, p_after: "2026-12-16T10:00:00+00:00" });
  await readMyGroups();
  expect(rpc).toHaveBeenLastCalledWith("my_groups");
  await markRead(GROUP, MESSAGE);
  expect(rpc).toHaveBeenLastCalledWith("mark_read", { p_group_id: GROUP, p_message_id: MESSAGE });
});

test("mark_read's unread total goes to the app icon badge (R4.9)", async () => {
  rpc.mockResolvedValueOnce({ data: 4, error: null });
  expect(await markRead(GROUP, MESSAGE)).toEqual({ ok: true, data: undefined });
  expect(setBadge).toHaveBeenLastCalledWith(4);
});

test("not_found from the database is a kind the screen can act on, with no message kept", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "not_found" } });
  expect(await readMessages({ groupId: GROUP })).toEqual({ ok: false, kind: "not_found" });
  expect(await markRead(GROUP, MESSAGE)).toEqual({ ok: false, kind: "not_found" });
});

test("a row that does not fit the contract is a failure, not a crash", async () => {
  rpc.mockResolvedValue({ error: null, data: [{ nonsense: true }] });
  expect(await readMessages({ groupId: GROUP })).toEqual({ ok: false, kind: "failed" });
});
