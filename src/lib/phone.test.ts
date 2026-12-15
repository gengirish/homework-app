import { describe, expect, it } from "vitest";

import { displayPhone, noPhone, toE164 } from "./phone";

describe("displayPhone", () => {
  it.each([
    ["null", null],
    ["undefined", undefined],
    ["an empty string", ""],
    ["spaces only", "   "],
    ["a number type", 447700900101],
    ["an object", { phone: "+447700900101" }],
  ])("shows a dash for %s, without throwing", (_, value) => {
    expect(displayPhone(value)).toBe(noPhone);
  });

  it("shows text it can't read as it is stored", () => {
    expect(displayPhone("123")).toBe("123");
  });

  it("formats a valid number the way people write it", () => {
    expect(displayPhone("+447700900101")).toBe("+44 7700 900101");
  });

  it("formats a valid number that has spaces in it", () => {
    expect(displayPhone(" +44 7700 900101 ")).toBe("+44 7700 900101");
  });
});

describe("toE164", () => {
  it.each([
    ["null", null],
    ["undefined", undefined],
    ["an empty string", ""],
    ["a number type", 447700900101],
    ["too few digits", "123"],
    ["letters", "not a phone"],
  ])("gives null for %s, without throwing", (_, value) => {
    expect(toE164(value)).toBeNull();
  });

  it("keeps a valid number", () => {
    expect(toE164("+447700900101")).toBe("+447700900101");
  });

  it("removes the spaces from a valid number", () => {
    expect(toE164("+44 7700 900101")).toBe("+447700900101");
  });
});
