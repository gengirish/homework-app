import { describe, expect, it } from "vitest";

import { buildCsv, csvCell, CSV_COLUMNS } from "./csv";
import { CONTACTS, fakeRows, META } from "./fixtures";
import type { ExportRow } from "./shared";

const one = (patch: Partial<ExportRow>): ExportRow => ({ ...fakeRows(1)[0], ...patch });

describe("csvCell", () => {
  it("quotes every field and doubles quote marks", () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(5)).toBe('"5"');
    expect(csvCell(null)).toBe('""');
  });

  it.each(["=SUM(A1)", "+1", "-1", "@cmd", "\tx", "\rx"])("neutralises a cell that starts with %j", (value) => {
    expect(csvCell(value)).toBe(`"'${value}"`);
  });

  it("leaves a safe cell alone", () => {
    expect(csvCell("Anil = teacher")).toBe('"Anil = teacher"');
  });
});

describe("buildCsv", () => {
  it("starts with a byte-order mark and the exact column list", () => {
    const csv = buildCsv(fakeRows(2), META);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv.slice(1).split("\r\n")[0]).toBe(CSV_COLUMNS.map((c) => `"${c}"`).join(","));
    expect([...CSV_COLUMNS]).toEqual([
      "message_id", "time_utc", "time_local", "sender", "label", "type", "text", "file",
      "file_size_bytes", "status", "hidden_at_local", "hidden_by", "hidden_reason",
    ]);
  });

  it("writes the database time as ISO UTC and the local time in the admin's zone", () => {
    const csv = buildCsv([one({ created_at: "2026-12-14T20:00:05.123456+00:00" })], META);
    expect(csv).toContain('"2026-12-14T20:00:05.123Z","2026-12-15 00:00:05"');
  });

  it("neutralises sender names and text that look like formulas", () => {
    const csv = buildCsv([one({ sender_name: "=HYPERLINK(1)", body: "@evil" })], META);
    expect(csv).toContain(`"'=HYPERLINK(1)"`);
    expect(csv).toContain(`"'@evil"`);
  });

  it("keeps the original of a hidden message when includeHidden is true", () => {
    const [row] = fakeRows(50).filter((r) => r.status === "hidden");
    const csv = buildCsv([row], META);
    expect(csv).toContain("Original words of a hidden message");
    expect(csv).toContain('"Wrong information"');
  });

  it("puts Removed by admin in place of the original when includeHidden is false", () => {
    const [row] = fakeRows(50).filter((r) => r.status === "hidden");
    const csv = buildCsv([row], { ...META, includeHidden: false });
    expect(csv).not.toContain("Original words");
    expect(csv).not.toContain("Wrong information");
    expect(csv).toContain('"Removed by admin"');
  });

  it("never holds a phone, email or login ID", () => {
    const rows = fakeRows(200);
    const csv = buildCsv(rows, META);
    for (const contact of CONTACTS) expect(csv).not.toContain(contact);
    expect(csv).not.toMatch(/@example\.com|\+44 ?7700|\+\d{10,}/);
  });
});
