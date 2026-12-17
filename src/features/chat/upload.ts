import { MAX_FILE_BYTES, type FileMime } from "@/lib/contracts/files";
import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { createClient } from "@/lib/supabase/client";

import { requestUpload } from "@/features/files/actions";

/**
 * The browser side of sending a photo or PDF: make the file ready, ask for a ticket, send the bytes
 * straight to Storage. The server then checks the stored bytes (sendAttachment); this file never
 * decides what is allowed, it only saves a round trip. Never throws: every failure is text.
 */

/** Long side of a photo after saving it again. Re-drawing it also drops the location data (rule 2). */
export const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.82;
const HEIC_BRANDS = ["heic", "heix", "hevc", "mif1", "heim", "heis", "hevm", "hevs", "msf1"];

export type Prepared = { blob: Blob; mime: FileMime; converted: boolean };

type Category = "pdf" | "photo" | "heic" | "other";

const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

function ascii(bytes: Uint8Array, at: number, text: string): boolean {
  return text.split("").every((ch, i) => bytes[at + i] === ch.charCodeAt(0));
}

/** By the first bytes where they tell us, then by the stated type, then by the name: phones give odd types. */
export async function categorise(file: Blob & { name?: string }): Promise<Category> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (ascii(head, 0, "%PDF-")) return "pdf";
  if (ascii(head, 4, "ftyp") && HEIC_BRANDS.includes(String.fromCharCode(...head.slice(8, 12)))) return "heic";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "photo";
  if (head[0] === 0x89 && ascii(head, 1, "PNG")) return "photo";

  const type = file.type.toLowerCase();
  const name = (file.name ?? "").toLowerCase();
  if (type === "image/heic" || type === "image/heif" || /\.(heic|heif)$/.test(name)) return "heic";
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (type === "image/jpeg" || type === "image/png" || /\.(jpe?g|png)$/.test(name)) return "photo";
  return "other";
}

type Decoded = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: Blob): Promise<Decoded | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  } catch {
    // Some browsers cannot read the options, or a format, here. An <img> may still read it.
  }
  let url: string | null = null;
  try {
    url = URL.createObjectURL(file);
    const objectUrl = url;
    const img = new Image();
    img.src = objectUrl;
    await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("empty");
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      release: () => {
        img.src = "";
        URL.revokeObjectURL(objectUrl);
      },
    };
  } catch {
    if (url) URL.revokeObjectURL(url);
    return null;
  }
}

/** Draws the photo again at no more than MAX_SIDE, as a JPEG. This is also how an iPhone's HEIC photo becomes a JPG. */
async function reencode(file: Blob): Promise<Blob | null> {
  const decoded = await decode(file);
  if (!decoded) return null;
  const canvas = document.createElement("canvas");
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(decoded.width, decoded.height));
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  } finally {
    decoded.release();
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** Checks and prepares what the person chose. The limit applies to what is sent, so it is checked last. */
export async function prepareFile(file: File): Promise<ActionResult<Prepared>> {
  try {
    if (file.size === 0) return fail(t("file.err_empty"));
    const category = await categorise(file);
    let blob: Blob;
    let mime: FileMime;
    let converted = false;
    if (category === "pdf") {
      blob = new Blob([file], { type: "application/pdf" });
      mime = "application/pdf";
    } else if (category === "photo" || category === "heic") {
      const result = await reencode(file);
      if (!result) return fail(t(category === "heic" ? "file.err_photo_convert" : "file.err_unreadable"));
      blob = result;
      mime = "image/jpeg";
      converted = category === "heic";
    } else {
      return fail(t("file.err_type"));
    }
    if (blob.size === 0) return fail(t("file.err_unreadable"));
    if (blob.size > MAX_FILE_BYTES) return fail(t("file.err_too_large"));
    return { ok: true, data: { blob, mime, converted } };
  } catch {
    return fail(t("file.err_unreadable"));
  }
}

export type UploadResult = ActionResult<{ path: string }> | { ok: false; message: string; cancelled: true };

// The two public values are read by their literal names so Next.js can fill them in for the browser, and so
// that loading this file never fails in a screen test that has no environment.
/** What the browser needs to send a signed upload: the same headers supabase-js adds to every Storage call. */
async function authHeaders(): Promise<Record<string, string>> {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  let bearer = key;
  try {
    const { data } = await createClient().auth.getSession();
    if (data.session?.access_token) bearer = data.session.access_token;
  } catch {
    // Without a session the signed token in the URL is still what allows the upload.
  }
  return { apikey: key, authorization: `Bearer ${bearer}` };
}

/**
 * The same request as supabase-js uploadToSignedUrl (storage-js StorageFileApi.uploadToSignedUrl, for a
 * Blob): PUT <url>/storage/v1/object/upload/sign/<bucket>/<path>?token=<token>, header x-upsert: false,
 * body a FormData with cacheControl "0" and the file under an empty field name. Sent with XMLHttpRequest
 * because fetch has no upload progress, and an XHR can be aborted.
 */
function sendWithProgress(args: {
  url: string;
  headers: Record<string, string>;
  body: FormData;
  signal: AbortSignal;
  onProgress: (percent: number) => void;
}): Promise<"done" | "failed" | "cancelled"> {
  const { url, headers, body, signal, onProgress } = args;
  return new Promise((resolve) => {
    if (signal.aborted) return resolve("cancelled");
    const xhr = new XMLHttpRequest();
    let settled = false;
    const finish = (outcome: "done" | "failed" | "cancelled") => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", onAbort);
      resolve(outcome);
    };
    const onAbort = () => {
      xhr.abort();
      finish("cancelled");
    };
    signal.addEventListener("abort", onAbort);
    xhr.open("PUT", url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, Math.max(0, Math.floor((event.loaded / event.total) * 100))));
      }
    };
    xhr.onload = () => finish(xhr.status >= 200 && xhr.status < 300 ? "done" : "failed");
    xhr.onerror = () => finish("failed");
    xhr.ontimeout = () => finish("failed");
    xhr.onabort = () => finish("cancelled");
    try {
      xhr.send(body);
    } catch {
      finish("failed");
    }
  });
}

/**
 * Asks for a ticket and sends the bytes straight to Storage, reporting whole percents as they go.
 * Aborting the signal stops the request and gives a `cancelled` result; a stray file it may leave under
 * the ticket path is removed by the hourly sweep of unlinked files. Never throws.
 */
export async function uploadPrepared(args: {
  groupId: string;
  prepared: Prepared;
  signal: AbortSignal;
  onProgress?: (percent: number) => void;
  onStage?: (stage: "preparing" | "uploading") => void;
}): Promise<UploadResult> {
  const { groupId, prepared, signal, onProgress, onStage } = args;
  const cancelledResult = { ok: false, message: t("file.err_upload_stopped"), cancelled: true } as const;
  try {
    if (signal.aborted) return cancelledResult;
    onStage?.("preparing");
    const ticket = await requestUpload({ groupId, mime: prepared.mime, size: prepared.blob.size });
    if (!ticket.ok) return ticket;
    if (signal.aborted) return cancelledResult;

    onStage?.("uploading");
    const headers = await authHeaders();
    if (signal.aborted) return cancelledResult;
    const path = ticket.data.path.replace(/^\/+|\/+$/g, "").replace(/\/+/g, "/");
    const url = new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/upload/sign/${ticket.data.bucket}/${path}`);
    url.searchParams.set("token", ticket.data.token);
    const body = new FormData();
    body.append("cacheControl", "0");
    body.append("", new Blob([prepared.blob], { type: prepared.mime }));

    onProgress?.(0);
    const outcome = await sendWithProgress({
      url: url.toString(),
      headers: { ...headers, "x-upsert": "false" },
      body,
      signal,
      onProgress: (percent) => onProgress?.(percent),
    });
    if (outcome === "cancelled") return cancelledResult;
    if (outcome === "failed") return fail(t("file.err_upload_failed"));
    onProgress?.(100);
    return { ok: true, data: { path: ticket.data.path } };
  } catch {
    return fail(t("file.err_upload_failed"));
  }
}
