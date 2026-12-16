import { describe, expect, it } from "vitest";

import type { ChatMessageRow, MyGroupRow } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";

import {
  asHidden,
  classifyFailure,
  clientIdKeeper,
  hideInList,
  hintId,
  initials,
  mergeMessages,
  newestAt,
  previewLine,
  sortGroups,
  totalUnread,
  unreadLabel,
  unreadText,
} from "./model";

const message = (id: string, at: string, extra: Partial<ChatMessageRow> = {}): ChatMessageRow => ({
  id,
  created_at: at,
  sender_id: "s1",
  sender_name: "Anil Kumar",
  sender_label: "Teacher",
  is_mine: false,
  body: `text ${id}`,
  attachment_mime: null,
  attachment_size: null,
  is_hidden: false,
  ...extra,
});

const group = (extra: Partial<MyGroupRow>): MyGroupRow => ({
  group_id: "g1",
  name: "Year 10 A Maths",
  subject_name: "Maths",
  class_name: "Year 10 A",
  last_message_id: "m1",
  last_sender_name: "Priya Menon",
  last_preview: "Hello",
  last_message_at: "2026-12-16T10:00:00+00:00",
  unread_count: 0,
  ...extra,
});

describe("unread badge (R4.2)", () => {
  it("shows the number up to 99 and 99+ above", () => {
    expect(unreadLabel(1)).toBe("1");
    expect(unreadLabel(99)).toBe("99");
    expect(unreadLabel(100)).toBe("99+");
    expect(unreadText(100)).toBe(t("groups.unread_badge_many"));
    expect(unreadText(3)).toBe("3 unread");
  });

  it("adds the counts of every group", () => {
    expect(totalUnread([group({ unread_count: 3 }), group({ unread_count: 100 })])).toBe(103);
  });
});

describe("the group list", () => {
  it("puts the newest activity first and groups with no messages last", () => {
    const rows = [
      group({ group_id: "a", name: "A", last_message_at: null }),
      group({ group_id: "b", name: "B", last_message_at: "2026-12-15T10:00:00+00:00" }),
      group({ group_id: "c", name: "C", last_message_at: "2026-12-16T10:00:00+00:00" }),
    ];
    expect(sortGroups(rows).map((row) => row.group_id)).toEqual(["c", "b", "a"]);
  });

  it("writes the last line with the sender, or You for my own", () => {
    expect(previewLine(group({}), "Riya Sharma")).toBe("Priya Menon: Hello");
    expect(previewLine(group({ last_sender_name: "Riya Sharma" }), "Riya Sharma")).toBe("You: Hello");
    expect(previewLine(group({ last_message_id: null, last_preview: null, last_sender_name: null }), "x")).toBe(
      t("groups.last_message.none"),
    );
    expect(previewLine(group({ last_preview: "Removed by admin" }), "x")).toBe("Priya Menon: Removed by admin");
  });

  it("makes initials from the first two words", () => {
    expect(initials("Year 10 A Maths")).toBe("Y1");
    expect(initials("")).toBe("?");
  });
});

describe("merging messages (R5.7, R6.9)", () => {
  it("adds new ones oldest first without doubling any", () => {
    const held = [message("a", "2026-12-16T10:00:00+00:00"), message("b", "2026-12-16T10:01:00+00:00")];
    const merged = mergeMessages(held, [message("b", "2026-12-16T10:01:00+00:00"), message("c", "2026-12-16T10:02:00+00:00")]);
    expect(merged.map((m) => m.id)).toEqual(["a", "b", "c"]);
    expect(newestAt(merged)).toBe("2026-12-16T10:02:00+00:00");
  });

  it("puts earlier pages in front", () => {
    const merged = mergeMessages([message("b", "2026-12-16T10:01:00+00:00")], [message("a", "2026-12-16T10:00:00+00:00")]);
    expect(merged.map((m) => m.id)).toEqual(["a", "b"]);
  });

  it("orders by the database's time, then the text of it, then the id", () => {
    const merged = mergeMessages([], [
      message("z", "2026-12-16T10:00:00.1234+00:00"),
      message("y", "2026-12-16T10:00:00.1235+00:00"),
      message("a", "2026-12-16T10:00:00.1235+00:00"),
    ]);
    expect(merged.map((m) => m.id)).toEqual(["z", "a", "y"]);
  });

  it("keeps a hidden message hidden when an older copy arrives again", () => {
    const hidden = asHidden(message("a", "2026-12-16T10:00:00+00:00"));
    const merged = mergeMessages([hidden], [message("a", "2026-12-16T10:00:00+00:00")]);
    expect(merged[0].is_hidden).toBe(true);
    expect(merged[0].body).toBeNull();
  });

  it("shows a hide that arrives with a later read", () => {
    const merged = mergeMessages(
      [message("a", "2026-12-16T10:00:00+00:00")],
      [message("a", "2026-12-16T10:00:00+00:00", { is_hidden: true, body: null })],
    );
    expect(merged[0].is_hidden).toBe(true);
  });
});

describe("a hidden message (R6.10, rule 6)", () => {
  it("drops its text and file but keeps its sender and time", () => {
    const list = [message("a", "2026-12-16T10:00:00+00:00", { attachment_mime: "image/jpeg", attachment_size: 5 })];
    const [hidden] = hideInList(list, "a");
    expect(hidden).toMatchObject({
      is_hidden: true,
      body: null,
      attachment_mime: null,
      attachment_size: null,
      sender_name: "Anil Kumar",
      created_at: "2026-12-16T10:00:00+00:00",
    });
  });

  it("ignores an id it does not hold", () => {
    const list = [message("a", "2026-12-16T10:00:00+00:00")];
    expect(hideInList(list, "zzz")).toEqual(list);
  });
});

describe("what a broadcast carries (G-rt-08)", () => {
  it("reads only the message id", () => {
    expect(hintId({ type: "broadcast", event: "message_hidden", payload: { message_id: "m1" } })).toBe("m1");
    expect(hintId({ message_id: "m1" })).toBe("m1");
    expect(hintId({ payload: {} })).toBeNull();
    expect(hintId(null)).toBeNull();
  });
});

describe("telling failures apart", () => {
  it("not_found is a group that is gone (rule 8)", () => {
    expect(classifyFailure({ code: "P0001", message: "not_found" })).toBe("not_found");
  });
  it("sees an ended session, a lost connection and anything else", () => {
    expect(classifyFailure({ status: 401, message: "x" })).toBe("session");
    expect(classifyFailure({ message: "JWT expired" })).toBe("session");
    expect(classifyFailure({ message: "TypeError: Failed to fetch" })).toBe("offline");
    expect(classifyFailure({ message: "boom" }, false)).toBe("offline");
    expect(classifyFailure({ code: "P0001", message: "rate_limited" })).toBe("failed");
  });
});

describe("the client id (MC52)", () => {
  it("is made once and kept until reset", () => {
    let n = 0;
    const keeper = clientIdKeeper(() => `id-${++n}`);
    expect(keeper.get()).toBe("id-1");
    expect(keeper.get()).toBe("id-1");
    keeper.reset();
    expect(keeper.get()).toBe("id-2");
  });
});
