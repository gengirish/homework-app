import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

const requestUpload = vi.fn();
vi.mock("@/features/files/actions", () => ({ requestUpload }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { getSession: async () => ({ data: { session: { access_token: "user-jwt" } } }) } }),
}));

const { uploadPrepared } = await import("./upload");

class FakeXhr {
  static last: FakeXhr;
  method = "";
  url = "";
  headers: Record<string, string> = {};
  body: unknown;
  status = 0;
  aborted = false;
  upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: unknown) {
    this.body = body;
  }
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
  progress(loaded: number, total: number) {
    this.upload.onprogress?.({ lengthComputable: true, loaded, total });
  }
  finish(status: number) {
    this.status = status;
    this.onload?.();
  }
}

const GROUP = "11111111-1111-4111-8111-111111111111";
const prepared = {
  blob: new Blob(["%PDF-1.4 hello"], { type: "application/pdf" }),
  mime: "application/pdf" as const,
  converted: false,
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "pub-key");
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
  FakeXhr.last = undefined as unknown as FakeXhr;
  requestUpload.mockReset();
  requestUpload.mockResolvedValue({ ok: true, data: { bucket: "files", path: "g/ticket.pdf", token: "tok 1" } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** Starts an upload and waits until its request has been sent. */
async function start(onProgress?: (p: number) => void) {
  const controller = new AbortController();
  const promise = uploadPrepared({ groupId: GROUP, prepared, signal: controller.signal, onProgress });
  await vi.waitFor(() => expect(FakeXhr.last?.body).toBeTruthy());
  return { promise, controller, xhr: FakeXhr.last };
}

test("sends the same request as supabase-js uploadToSignedUrl", async () => {
  const { promise, xhr } = await start();
  expect(xhr.method).toBe("PUT");
  expect(xhr.url).toBe("http://127.0.0.1:54321/storage/v1/object/upload/sign/files/g/ticket.pdf?token=tok+1");
  expect(xhr.headers).toMatchObject({ "x-upsert": "false", apikey: "pub-key", authorization: "Bearer user-jwt" });
  const body = xhr.body as FormData;
  expect(body.get("cacheControl")).toBe("0");
  const file = body.get("") as File;
  expect(file.size).toBe(prepared.blob.size);
  expect(file.type).toBe("application/pdf");
  xhr.finish(200);
  expect(await promise).toEqual({ ok: true, data: { path: "g/ticket.pdf" } });
});

test("reports whole percents as the bytes go", async () => {
  const seen: number[] = [];
  const { promise, xhr } = await start((p) => seen.push(p));
  xhr.progress(1, 3);
  xhr.progress(2, 3);
  xhr.progress(3, 3);
  xhr.finish(200);
  await promise;
  expect(seen).toEqual([0, 33, 66, 100, 100]);
});

test("a non-2xx answer is the upload failed text", async () => {
  const { promise, xhr } = await start();
  xhr.finish(403);
  expect(await promise).toEqual({ ok: false, message: t("file.err_upload_failed") });
});

test("a network error is the upload failed text", async () => {
  const { promise, xhr } = await start();
  xhr.onerror?.();
  expect(await promise).toEqual({ ok: false, message: t("file.err_upload_failed") });
});

test("aborting while uploading stops the request and gives a cancelled result", async () => {
  const { promise, controller, xhr } = await start();
  controller.abort();
  const result = await promise;
  expect(xhr.aborted).toBe(true);
  expect(result).toMatchObject({ ok: false, cancelled: true });
});

test("aborting before the ticket arrives sends nothing", async () => {
  const controller = new AbortController();
  let release: (v: unknown) => void = () => {};
  requestUpload.mockReturnValueOnce(new Promise((r) => (release = r)));
  const promise = uploadPrepared({ groupId: GROUP, prepared, signal: controller.signal });
  controller.abort();
  release({ ok: true, data: { bucket: "files", path: "g/t.pdf", token: "x" } });
  expect(await promise).toMatchObject({ ok: false, cancelled: true });
  expect(FakeXhr.last).toBeUndefined();
});

test("a refused ticket is passed on as text", async () => {
  requestUpload.mockResolvedValueOnce({ ok: false, message: "No." });
  const result = await uploadPrepared({ groupId: GROUP, prepared, signal: new AbortController().signal });
  expect(result).toEqual({ ok: false, message: "No." });
});
