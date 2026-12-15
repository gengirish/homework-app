import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { formatTime } from "@/lib/format";

import { LocalTime } from "./local-time";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("shows the time in the browser's own zone, with the instant in dateTime", () => {
  const { container } = render(<LocalTime iso="2026-12-14T14:30:00Z" style="time" />);
  const time = container.querySelector("time");
  expect(time?.getAttribute("datetime")).toBe("2026-12-14T14:30:00Z");
  expect(time?.textContent).toBe(formatTime("2026-12-14T14:30:00Z"));
});

test("a day separator says Today for a message sent today", () => {
  vi.useFakeTimers({ now: new Date("2026-12-14T12:00:00") });
  const { container } = render(<LocalTime iso={new Date("2026-12-14T09:00:00").toISOString()} style="day" />);
  expect(container.textContent).toBe("Today");
});
