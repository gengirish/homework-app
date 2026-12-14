/* eslint-disable @typescript-eslint/no-explicit-any -- the fakes only need to look like the browser and the clients */
import { beforeEach, expect, test, vi } from "vitest";

import type { UploadLimits } from "@/lib/contracts/files";
import { t } from "@/lib/copy";

import { pdf } from "./test-bytes";

const requestUpload = vi.fn();
const finishUpload = vi.fn();
const uploadToSignedUrl = vi.fn();
const from = vi.fn(() => ({ uploadToSignedUrl }));

vi.mock("./actions", () => ({ requestUpload, finishUpload }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ storage: { from } }) }));

const { uploadFile } = await import("./upload");

const limits: UploadLimits = { maxFileMb: 1, maxFiles: 5, mimes: ["application/pdf", "image/jpeg", "image/png"] };
const PARENT = "00000000-0000-4000-8000-0000000000d1";
const LINKED = { ok: true, data: { id: "f1", mime: "image/jpeg", size: 7 } };

let drawn: { width: number; height: number }[];
let encoded: { type: string | undefined; quality: number | undefined }[];
let bitmaps: { close: ReturnType<typeof vi.fn> }[];
let bitmapSize: { width: number; height: number };
let decodeFails: boolean;
let encodedSize: number;

const bytesOf = (...n: number[]) => Uint8Array.from(n);
const photo = (name = "a.jpg", type = "image/jpeg") => new File([bytesOf(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4)], name, { type });

beforeEach(() => {
  vi.clearAllMocks();
  drawn = [];
  encoded = [];
  bitmaps = [];
  bitmapSize = { width: 1000, height: 800 };
  decodeFails = false;
  encodedSize = 7;
  requestUpload.mockResolvedValue({ ok: true, data: { bucket: "submission-files", path: "a/b/1/x.jpg", token: "tok" } });
  finishUpload.mockResolvedValue(LINKED);
  uploadToSignedUrl.mockResolvedValue({ data: { path: "x" }, error: null });

  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => {
      if (decodeFails) throw new Error("cannot decode");
      const bitmap = { ...bitmapSize, close: vi.fn() };
      bitmaps.push(bitmap);
      return bitmap;
    }),
  );
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      naturalWidth = 0;
      naturalHeight = 0;
      decode() {
        return Promise.reject(new Error("cannot decode"));
      }
    },
  );
  HTMLCanvasElement.prototype.getContext = vi.fn(function (this: HTMLCanvasElement) {
    return {
      fillStyle: "",
      fillRect: vi.fn(),
      drawImage: () => drawn.push({ width: this.width, height: this.height }),
    };
  }) as any;
  HTMLCanvasElement.prototype.toBlob = function (callback: BlobCallback, type?: string, quality?: number) {
    encoded.push({ type, quality });
    callback(new Blob([new Uint8Array(encodedSize)], { type }));
  } as any;
});

const send = (file: File, extra: Record<string, unknown> = {}) =>
  uploadFile({ kind: "submission_file", parentId: PARENT, file, limits, ...extra });

test("a photo is always re-encoded as a JPG, even a small one, and sent with cacheControl 0", async () => {
  const result = await send(photo());
  expect(result).toEqual(LINKED);
  expect(encoded).toEqual([{ type: "image/jpeg", quality: 0.82 }]);
  expect(drawn).toEqual([{ width: 1000, height: 800 }]); // not larger than 2,200, so not scaled
  expect(requestUpload).toHaveBeenCalledWith({ kind: "submission_file", parentId: PARENT, mime: "image/jpeg", size: 7 });

  const [path, token, body, options] = uploadToSignedUrl.mock.calls[0];
  expect([path, token]).toEqual(["a/b/1/x.jpg", "tok"]);
  expect(body.size).toBe(7); // the new picture, not the original
  expect(body.type).toBe("image/jpeg");
  expect(options).toEqual({ cacheControl: "0", contentType: "image/jpeg", upsert: false });
  expect(from).toHaveBeenCalledWith("submission-files");
  expect(finishUpload).toHaveBeenCalledWith({ kind: "submission_file", parentId: PARENT, path: "a/b/1/x.jpg" });
  expect(bitmaps[0].close).toHaveBeenCalled();
});

test("a PNG is also drawn again as a JPG, and a big photo is scaled to 2,200 on its long side", async () => {
  bitmapSize = { width: 4400, height: 2200 };
  await send(new File([bytesOf(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)], "a.png", { type: "image/png" }));
  expect(drawn).toEqual([{ width: 2200, height: 1100 }]);
  expect(encoded[0].type).toBe("image/jpeg");
  expect(requestUpload.mock.calls[0][0].mime).toBe("image/jpeg");
});

test("a PDF is sent unchanged", async () => {
  const file = new File([pdf()], "work.pdf", { type: "" });
  await send(file);
  expect(encoded).toHaveLength(0);
  const body = uploadToSignedUrl.mock.calls[0][2] as Blob;
  expect(body.type).toBe("application/pdf");
  expect(body.size).toBe(pdf().length);
  expect(requestUpload).toHaveBeenCalledWith({ kind: "submission_file", parentId: PARENT, mime: "application/pdf", size: pdf().length });
  expect(uploadToSignedUrl.mock.calls[0][3]).toMatchObject({ cacheControl: "0", upsert: false });
});

test("stages are reported in order", async () => {
  const stages: string[] = [];
  await send(photo(), { onStage: (s: string) => stages.push(s) });
  expect(stages).toEqual(["preparing", "uploading", "checking"]);
});

test("HEIC is converted when the browser can read it, found by type, name or first bytes", async () => {
  const ftyp = new File([bytesOf(0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0)], "IMG_1", { type: "" });
  for (const file of [new File([bytesOf(1, 2, 3)], "a.heic", { type: "image/heic" }), new File([bytesOf(1, 2, 3)], "a.HEIF", { type: "" }), ftyp]) {
    const result = await send(file);
    expect(result).toEqual({ ...LINKED, converted: true });
  }
  expect(encoded).toHaveLength(3);
});

test("HEIC the browser cannot read gives the HEIC text, and nothing is requested", async () => {
  decodeFails = true;
  const result = await send(new File([bytesOf(1, 2, 3)], "a.heic", { type: "image/heic" }));
  expect(result).toEqual({ ok: false, message: t("student.homework.file_error_heic") });
  expect(requestUpload).not.toHaveBeenCalled();
});

test("when the bitmap cannot be made, an image element is tried before giving up", async () => {
  decodeFails = true;
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      naturalWidth = 640;
      naturalHeight = 480;
      decode() {
        return Promise.resolve();
      }
    },
  );
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  expect(await send(photo())).toEqual(LINKED);
  expect(drawn).toEqual([{ width: 640, height: 480 }]);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:x");
});

test("a photo that will not decode gives the damaged-file text", async () => {
  decodeFails = true;
  expect(await send(photo())).toEqual({ ok: false, message: t("student.homework.file_error_corrupt") });
  expect(requestUpload).not.toHaveBeenCalled();
});

test("anything else is refused before upload", async () => {
  const exe = new File([bytesOf(0x4d, 0x5a, 0x90, 0)], "a.pdf.exe", { type: "application/x-msdownload" });
  expect(await send(exe)).toEqual({ ok: false, message: t("student.homework.file_error_type") });
  expect(await send(new File([bytesOf(1, 2)], "a.docx", { type: "" }))).toEqual({ ok: false, message: t("student.homework.file_error_type") });
  expect(requestUpload).not.toHaveBeenCalled();
});

test("the size limit is checked after compressing, and before asking the server", async () => {
  encodedSize = 2 * 1048576;
  expect(await send(photo())).toEqual({ ok: false, message: t("student.homework.file_error_too_large", { max_size: "1 MB" }) });
  encodedSize = 7;
  expect(await send(new File([new Uint8Array(1048576 + 1).fill(0x25)], "big.pdf", { type: "application/pdf" }))).toMatchObject({ ok: false });
  expect(requestUpload).not.toHaveBeenCalled();
});

test("a homework PDF: PDFs go, photos are refused with the teacher's text", async () => {
  const teacher = { kind: "homework_pdf", parentId: PARENT, limits } as const;
  expect(await uploadFile({ ...teacher, file: photo() })).toEqual({ ok: false, message: t("teacher.homework_create.pdf_error_type") });
  expect(requestUpload).not.toHaveBeenCalled();
  await uploadFile({ ...teacher, file: new File([pdf()], "a.pdf", { type: "application/pdf" }) });
  expect(requestUpload.mock.calls[0][0]).toMatchObject({ kind: "homework_pdf", mime: "application/pdf" });
});

test("a refusal from the server comes back as it is", async () => {
  requestUpload.mockResolvedValue({ ok: false, message: "No." });
  expect(await send(photo())).toEqual({ ok: false, message: "No." });
  expect(uploadToSignedUrl).not.toHaveBeenCalled();
});

test("a network failure at any step gives the interrupted text and never throws", async () => {
  const interrupted = { ok: false, message: t("student.homework.upload_interrupted") };

  requestUpload.mockRejectedValueOnce(new TypeError("fetch failed"));
  expect(await send(photo())).toEqual(interrupted);

  uploadToSignedUrl.mockResolvedValueOnce({ data: null, error: { message: "network" } });
  expect(await send(photo())).toEqual(interrupted);

  uploadToSignedUrl.mockRejectedValueOnce(new TypeError("fetch failed"));
  expect(await send(photo())).toEqual(interrupted);

  finishUpload.mockRejectedValueOnce(new TypeError("fetch failed"));
  expect(await send(photo())).toEqual(interrupted);

  requestUpload.mockRejectedValueOnce(new TypeError("fetch failed"));
  const teacher = await uploadFile({ kind: "homework_pdf", parentId: PARENT, limits, file: new File([pdf()], "a.pdf", { type: "application/pdf" }) });
  expect(teacher).toEqual({ ok: false, message: t("teacher.homework_create.pdf_error_upload") });
});
