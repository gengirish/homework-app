import { describe, expect, it } from "vitest";

import { safeNextPath } from "./safe-next";

describe("safeNextPath", () => {
  it.each(["/", "/student", "/teacher/homework?page=2", "/admin/users#top"])("allows %s", (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    "//evil.example.com",
    "///evil.example.com",
    "/\\evil.example.com",
    "\\evil.example.com",
    "https://evil.example.com",
    "javascript:alert(1)",
    "student",
    "",
    "/ok\nSet-Cookie: x=1",
    "/ok\r",
    "/a\tb",
    "/a\u0000b",
    "/a\u007fb",
    `/${"a".repeat(3000)}`,
  ])("refuses %j", (path) => {
    expect(safeNextPath(path)).toBeNull();
  });

  it("refuses values that are not text", () => {
    expect(safeNextPath(undefined)).toBeNull();
    expect(safeNextPath(["/a"])).toBeNull();
    expect(safeNextPath(null)).toBeNull();
  });
});
