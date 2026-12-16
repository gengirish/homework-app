import { describe, expect, it } from "vitest";

import { buildHistoryArgs, historyHref, historySearch } from "./history-filters";

const GROUP = "11111111-1111-4111-8111-111111111111";
const PERSON = "22222222-2222-4222-8222-222222222222";
const MSG = "33333333-3333-4333-8333-333333333333";

describe("historySearch", () => {
  it("has plain defaults", () => {
    expect(historySearch.parse({})).toMatchObject({ tab: "messages", type: "all" });
  });

  it("drops what it cannot read instead of failing", () => {
    const f = historySearch.parse({ tab: "x", from: "13/12/2026", type: "bad", tz: "Mars/Base", sender: "no" });
    expect(f).toMatchObject({ tab: "messages", type: "all", from: undefined, tz: undefined, sender: undefined });
  });
});

describe("buildHistoryArgs", () => {
  it("sends only the limit when nothing is filtered", () => {
    expect(buildHistoryArgs(GROUP, historySearch.parse({}), 51)).toEqual({ p_group_id: GROUP, p_limit: 51 });
  });

  it("turns the days into instants in the admin's zone, the last day included", () => {
    const f = historySearch.parse({ from: "2026-12-01", to: "2026-12-14", tz: "Asia/Dubai" });
    const args = buildHistoryArgs(GROUP, f, 51);
    expect(args.p_from).toBe("2026-11-30T20:00:00.000Z");
    expect(args.p_to).toBe("2026-12-14T20:00:00.000Z");
  });

  it("accepts one end only, and reads a backwards range the right way round", () => {
    const only = buildHistoryArgs(GROUP, historySearch.parse({ from: "2026-12-01" }), 51);
    expect(only.p_from).toBe("2026-12-01T00:00:00.000Z");
    expect(only).not.toHaveProperty("p_to");
    const back = buildHistoryArgs(GROUP, historySearch.parse({ from: "2026-12-14", to: "2026-12-01" }), 51);
    expect(back.p_from).toBe("2026-12-01T00:00:00.000Z");
    expect(back.p_to).toBe("2026-12-15T00:00:00.000Z");
  });

  it("passes sender, type and the paging cursor", () => {
    const f = historySearch.parse({ sender: PERSON, type: "hidden", beforeAt: "2026-12-14T10:00:00.123456+00:00", beforeId: MSG });
    expect(buildHistoryArgs(GROUP, f, 51)).toEqual({
      p_group_id: GROUP,
      p_sender: PERSON,
      p_type: "hidden",
      p_before_at: "2026-12-14T10:00:00.123456+00:00",
      p_before_id: MSG,
      p_limit: 51,
    });
  });

  it("ignores half a cursor, and ignores the type filter on the files tab", () => {
    const f = historySearch.parse({ tab: "files", type: "text", beforeAt: "2026-12-14T10:00:00Z" });
    expect(buildHistoryArgs(GROUP, f, 51)).toEqual({ p_group_id: GROUP, p_limit: 51 });
    expect(buildHistoryArgs(GROUP, f, 51, "photo").p_type).toBe("photo");
  });
});

describe("historyHref", () => {
  it("keeps the filters and moves the cursor", () => {
    const f = historySearch.parse({ from: "2026-12-01", type: "pdf", tz: "UTC" });
    const href = historyHref(GROUP, f, { beforeAt: "2026-12-14T10:00:00Z", beforeId: MSG });
    const query = new URLSearchParams(href.split("?")[1]);
    expect(query.get("from")).toBe("2026-12-01");
    expect(query.get("type")).toBe("pdf");
    expect(query.get("beforeId")).toBe(MSG);
  });

  it("drops the cursor when the tab changes", () => {
    const f = historySearch.parse({ beforeAt: "2026-12-14T10:00:00Z", beforeId: MSG });
    const href = historyHref(GROUP, f, { tab: "changes", beforeAt: null, beforeId: null });
    expect(href).not.toContain("before");
    expect(href).toContain("tab=changes");
  });
});
