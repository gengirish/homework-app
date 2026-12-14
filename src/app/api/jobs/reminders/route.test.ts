import { beforeEach, expect, test, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

import { createDeadlineReminders } from "@/features/reminders/run";

import { POST } from "./route";

beforeEach(() => rpc.mockReset());

test("a request that isn't a scheduled run is refused and does nothing", async () => {
  const response = await POST(new Request("https://example.com/api/jobs/reminders", { method: "POST" }));
  expect(response.status).toBe(400);
  expect(rpc).not.toHaveBeenCalled();
});

test("asks the database to make the reminders", async () => {
  rpc.mockResolvedValue({ data: 3, error: null });
  await expect(createDeadlineReminders()).resolves.toBe(3);
  expect(rpc).toHaveBeenCalledExactlyOnceWith("create_deadline_reminders");
});

test("a failure never repeats what the database said", async () => {
  rpc.mockResolvedValue({ data: null, error: { message: "secret detail" } });
  await expect(createDeadlineReminders()).rejects.toThrow("Could not create the deadline reminders");
});
