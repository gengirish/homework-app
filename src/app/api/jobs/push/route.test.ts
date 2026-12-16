// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const deliver = vi.fn();
const sweepFiles = vi.fn();
const rpc = vi.fn();
vi.mock("@/features/push/server/sender", () => ({ RUN_MS: 45_000, deliver: (...a: unknown[]) => deliver(...a) }));
vi.mock("@/features/files/sweep", () => ({ sweepFiles: (...a: unknown[]) => sweepFiles(...a) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

import { isScheduler } from "../job-auth";
import { GET as sweepGET } from "../sweep/route";

import { GET as pushGET } from "./route";

const SECRET = "s".repeat(40);
const request = (path: string, auth?: string) =>
  new Request(`http://localhost/api/jobs/${path}`, { headers: auth ? { authorization: auth } : {} });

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

describe("the job routes", () => {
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

  it("answer 404 and do nothing for anyone else (R11.15)", async () => {
    for (const auth of [undefined, "Bearer wrong", `Basic ${SECRET}`]) {
      expect((await pushGET(request("push", auth))).status).toBe(404);
      expect((await sweepGET(request("sweep", auth))).status).toBe(404);
    }
    expect(deliver).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    expect(sweepFiles).not.toHaveBeenCalled();
  });

  it("answer 404 when CRON_SECRET isn't set, even to an empty bearer", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await pushGET(request("push", "Bearer "))).status).toBe(404);
    expect((await sweepGET(request("sweep", "Bearer "))).status).toBe(404);
    expect(deliver).not.toHaveBeenCalled();
  });

  it("push: sends queued pushes for up to 45 seconds and answers counts only", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-20T10:17:00Z") });
    const res = await pushGET(request("push", `Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ push: { claimed: 2, sent: 2, retry: 0, failed: 0 } });
    expect(deliver).toHaveBeenCalledWith({ rpc }, { until: Date.parse("2026-12-20T10:17:45Z") });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sweep: sweeps old rows and leftover files, and answers counts only", async () => {
    const res = await sweepGET(request("sweep", `Bearer ${SECRET}`));
    expect(await res.json()).toEqual({ outbox_rows: 1, rate_rows: 4, approvals: 0, files: 3 });
    expect(rpc).toHaveBeenCalledWith("sweep");
    expect(deliver).not.toHaveBeenCalled();
  });

  it("sweep: still deletes leftover files when sweep() fails, and logs a code", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { code: "57014", message: "canceling statement" } });
    expect(await (await sweepGET(request("sweep", `Bearer ${SECRET}`))).json()).toEqual({ files: 3 });
    expect(error).toHaveBeenCalledWith("sweep failed: 57014");
    error.mockRestore();
  });
});
