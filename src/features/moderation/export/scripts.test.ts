import { describe, expect, it } from "vitest";

import { splitRuns } from "./scripts";

describe("splitRuns", () => {
  it("keeps a Latin text in one run", () => {
    expect(splitRuns("Anil Kumar, Teacher 12")).toEqual([{ script: "latin", text: "Anil Kumar, Teacher 12" }]);
  });

  it("splits Latin, Devanagari and Arabic, keeping spaces with the run before", () => {
    expect(splitRuns("Hi राहुल शर्मा مرحبا ok")).toEqual([
      { script: "latin", text: "Hi " },
      { script: "devanagari", text: "राहुल शर्मा " },
      { script: "arabic", text: "مرحبا" },
      { script: "latin", text: " ok" },
    ]);
  });

  it("starts with neutral characters in the first run", () => {
    expect(splitRuns("  (राहुल)")[0]).toEqual({ script: "devanagari", text: "  (राहुल)" });
  });

  it("drops control characters", () => {
    expect(splitRuns("a\u0000b")).toEqual([{ script: "latin", text: "ab" }]);
  });
});
