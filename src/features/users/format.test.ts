import { describe, expect, it } from "vitest";

import { showLogin, splitLogin } from "./format";

describe("showLogin", () => {
  it("formats the number and adds the shared-phone letter", () => {
    expect(showLogin("+447700900123", "b")).toBe("+44 7700 900123 b");
  });

  it("shows a dash, with no letter, for a person with no phone", () => {
    expect(showLogin(null, null)).toBe("—");
    expect(showLogin(undefined, "b")).toBe("—");
  });
});

describe("splitLogin", () => {
  it("splits a number into its country and the national form", () => {
    expect(splitLogin("+447700900123", "b")).toEqual({ country: "GB", number: "07700 900123 b" });
  });

  it("opens with an empty box for a person with no usable phone", () => {
    expect(splitLogin(null, null)).toEqual({ country: "GB", number: "" });
    expect(splitLogin("123", null)).toEqual({ country: "GB", number: "" });
  });
});
