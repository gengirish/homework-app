import { describe, expect, it } from "vitest";

import { childrenByParent, parentLabel, parentsToRemove } from "./people";

describe("parentLabel", () => {
  it("names one, two or many children", () => {
    expect(parentLabel([])).toBe("Parent");
    expect(parentLabel(["Riya Sharma"])).toBe("Parent of Riya");
    expect(parentLabel(["Riya Sharma", "Kabir Shah"])).toBe("Parent of Riya and Kabir");
    expect(parentLabel(["Riya Sharma", "Kabir Shah", "Neha Gupta"])).toBe("Parent of Riya and 2 others");
  });
});

describe("parentsToRemove", () => {
  const links = [
    { parentId: "p1", studentId: "s1" },
    { parentId: "p2", studentId: "s1" },
    { parentId: "p2", studentId: "s2" },
    { parentId: "p3", studentId: "s1" },
  ];

  it("offers parents with no other child in the group", () => {
    // p2 also has s2 in the group; p3 is not a member.
    expect(parentsToRemove("s1", links, new Set(["s1", "s2", "p1", "p2"]))).toEqual(["p1"]);
  });

  it("offers a parent whose other child is not in the group", () => {
    expect(parentsToRemove("s1", links, new Set(["s1", "p1", "p2"]))).toEqual(["p1", "p2"]);
  });
});

describe("childrenByParent", () => {
  it("names only the students given", () => {
    const links = [
      { parentId: "p1", studentId: "s1" },
      { parentId: "p1", studentId: "s2" },
    ];
    expect(childrenByParent(links, new Map([["s1", "Riya"]])).get("p1")).toEqual(["Riya"]);
  });
});
