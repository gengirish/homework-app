import { expect, test } from "vitest";

import { formatSize } from "./size";

test("sizes read as people say them", () => {
  expect(formatSize(0)).toBe("0 B");
  expect(formatSize(512)).toBe("512 B");
  expect(formatSize(240 * 1024)).toBe("240 KB");
  expect(formatSize(1)).toBe("1 B");
  expect(formatSize(1100)).toBe("1 KB");
  expect(formatSize(Math.round(1.1 * 1048576))).toBe("1.1 MB");
  expect(formatSize(10 * 1048576)).toBe("10 MB");
  expect(formatSize(20 * 1048576)).toBe("20 MB");
  expect(formatSize(Number.NaN)).toBe("0 B");
});
