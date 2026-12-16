// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const deliver = vi.fn();
const sweepFiles = vi.fn();
const rpc = vi.fn();
vi.mock("@/features/push/server/sender", () => ({ deliver: (...a: unknown[]) => deliver(...a) }));
vi.mock("@/features/files/sweep", () => ({ sweepFiles: (...a: unknown[]) => sweepFiles(...a) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

import { isScheduler } from "../job-auth";

import { GET } from "./route";

const SECRET = "s".repeat(40);
const call = (auth?: string) =>
  GET(new Request("http://localhost/api/jobs/push", { headers: auth ? { authorization: auth } : {} }));

describe("isScheduler", () => {
  it("takes only the exact bearer secret", () => {
    expect(isScheduler(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(isScheduler(SECRET, SECRET)).toBe(false);
    expect(isScheduler(`Bearer ${SECRET}x`, SECRET)).toBe(false);
    expect(isScheduler(`bearer ${SECRET}`, SECRET)).toBe(false);
    expect(isScheduler(null, SECRET)).toBe(false);
  });

  it("refuses everyone while the secret is missing or short", () => {
    expect(isScheduler("Bearer ", "")).toBe(false);
    expect(isScheduler("Bearer undefined", undefined)).toBe(false);
    expect(isScheduler("Bearer short", "short")).toBe(false);
  });
});

describe("GET /api/jobs/push", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", SECRET);
    deliver.mockResolvedValue({ claimed: 2, sent: 2, retry: 0, failed: 0 });
    sweepFiles.mockResolvedValue(3);
    rpc.mockResolvedValue({ data: [{ outbox_rows: 1, rate_rows: 4, approvals: 0 }], error: null });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("answers 404 and does nothing for anyone else (R11.15)", async () => {
    for (const auth of [undefined, "Bearer wrong", `Basic ${SECRET}`]) {
      const res = await call(auth);
      expect(res.status).toBe(404);
    }
    expect(deliver).not.toHaveBeenCalled();
  });

  it("answers 404 when CRON_SECRET isn't set, even to an empty bearer", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(404);
    expect(deliver).not.toHaveBeenCalled();
  });

  it("sends queued pushes for up to 50 seconds and answers counts only", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-20T10:17:00Z") });
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ push: { claimed: 2, sent: 2, retry: 0, failed: 0 }, sweep: null });
    expect(deliver).toHaveBeenCalledWith({ rpc }, { until: Date.parse("2026-12-20T10:17:50Z") });
    expect(rpc).not.toHaveBeenCalled();
    expect(sweepFiles).not.toHaveBeenCalled();
  });

  it("on the hour, also sweeps old rows and leftover files", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-20T11:00:05Z") });
    const res = await call(`Bearer ${SECRET}`);
    expect(await res.json()).toEqual({
      push: { claimed: 2, sent: 2, retry: 0, failed: 0 },
      sweep: { outbox_rows: 1, rate_rows: 4, approvals: 0, files: 3 },
    });
    expect(rpc).toHaveBeenCalledWith("sweep");
  });
});
