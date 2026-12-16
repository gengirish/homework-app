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

/**
 * Asks for a ticket and sends the bytes straight to Storage. `cancelled` is read between the steps:
 * supabase-js gives no progress or abort for a signed upload, so a cancel stops what comes next and an
 * upload already on its way is left for the sweep to remove.
 */
export async function uploadPrepared(args: {
  groupId: string;
  prepared: Prepared;
  cancelled: () => boolean;
  onStage?: (stage: "preparing" | "uploading") => void;
}): Promise<ActionResult<{ path: string }>> {
  const { groupId, prepared, cancelled, onStage } = args;
  try {
    onStage?.("preparing");
    const ticket = await requestUpload({ groupId, mime: prepared.mime, size: prepared.blob.size });
    if (!ticket.ok) return ticket;
    if (cancelled()) return fail(t("file.err_upload_stopped"));

    onStage?.("uploading");
    const sent = await createClient()
      .storage.from(ticket.data.bucket)
      .uploadToSignedUrl(ticket.data.path, ticket.data.token, prepared.blob, {
        cacheControl: "0",
        contentType: prepared.mime,
        upsert: false,
      });
    if (sent.error) return fail(t("file.err_upload_failed"));
    return { ok: true, data: { path: ticket.data.path } };
  } catch {
    return fail(t("file.err_upload_failed"));
  }
}
