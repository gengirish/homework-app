import { describe, expect, it } from "vitest";

import { countryOptions } from "./countries";

describe("countryOptions", () => {
  const { first, others } = countryOptions();

  it("puts the UAE, US, UK and India first, in that order", () => {
    expect(first.map((option) => option.code)).toEqual(["AE", "US", "GB", "IN"]);
    expect(first[2].label).toBe("United Kingdom (+44)");
  });

  it("lists every other country once, by name, with its calling code", () => {
    const codes = others.map((option) => option.code);
    expect(codes).not.toContain("GB");
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toContain("FR");
    expect(others.find((option) => option.code === "FR")?.label).toBe("France (+33)");
    const labels = others.map((option) => option.label);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, "en")));
  });
});
