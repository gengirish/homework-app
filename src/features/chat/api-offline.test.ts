import { expect, test, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));
vi.mock("@/features/push", () => ({ setBadge: vi.fn() }));

const { readMyGroups } = await import("./api");

test("a lost connection is offline and a thrown error never escapes", async () => {
  rpc.mockImplementation(() => Promise.reject(new TypeError("Failed to fetch")));
  expect(await readMyGroups()).toEqual({ ok: false, kind: "offline" });
});
