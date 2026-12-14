import type { ActionResult } from "@/lib/contracts/result";
import type { FileKind, LinkedFile, UploadLimits } from "@/lib/contracts/files";
import { t } from "@/lib/copy";
import { createClient } from "@/lib/supabase/client";

import { finishUpload, requestUpload } from "./actions";
import { formatSize } from "./size";

/**
 * Browser side of an upload: make the file ready, ask for a ticket, send the bytes straight to
 * Storage, then ask the server to check and link them. Never throws: every failure is text.
 */

/** Long side of a photo after compressing. */
const MAX_SIDE = 2200;
const JPEG_QUALITY = 0.82;
const HEIC_BRANDS = ["heic", "heix", "hevc", "mif1", "heim", "heis", "hevm", "hevs", "msf1"];

type Category = "pdf" | "photo" | "heic" | "other";
type Outcome = ActionResult<LinkedFile> & { converted?: boolean };

const fail = (message: string): Outcome => ({ ok: false, message });

function interruptedText(kind: FileKind): string {
  return t(kind === "submission_file" ? "student.homework.upload_interrupted" : "teacher.homework_create.pdf_error_upload");
}

function typeText(kind: FileKind): string {
  return t(kind === "submission_file" ? "student.homework.file_error_type" : "teacher.homework_create.pdf_error_type");
}

function tooLargeText(kind: FileKind, limits: UploadLimits): string {
  const max_size = formatSize(limits.maxFileMb * 1048576);
  return t(kind === "submission_file" ? "student.homework.file_error_too_large" : "teacher.homework_create.pdf_error_size", {
    max_size,
  });
}

function ascii(bytes: Uint8Array, at: number, text: string): boolean {
  return text.split("").every((ch, i) => bytes[at + i] === ch.charCodeAt(0));
}

/** By the first bytes where they tell us, then by the stated type, then by the name: phones give odd types. */
async function categorise(file: File): Promise<Category> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (ascii(head, 0, "%PDF-")) return "pdf";
  if (ascii(head, 4, "ftyp") && HEIC_BRANDS.includes(String.fromCharCode(...head.slice(8, 12)))) return "heic";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "photo";
  if (head[0] === 0x89 && ascii(head, 1, "PNG")) return "photo";

  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (type === "image/heic" || type === "image/heif" || /\.(heic|heif)$/.test(name)) return "heic";
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (type === "image/jpeg" || type === "image/png" || /\.(jpe?g|png)$/.test(name)) return "photo";
  return "other";
}

type Decoded = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: File): Promise<Decoded | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  } catch {
    // Some browsers cannot read options, or a format, here. An <img> may still read it.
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

/**
 * Always draws the photo again and saves it as a JPG, even a small one: that is what drops the
 * place the photo was taken. Transparent PNGs get a white background.
 */
async function reencode(file: File): Promise<Blob | null> {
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

export async function uploadFile(args: {
  kind: FileKind;
  parentId: string;
  file: File;
  limits: UploadLimits;
  onStage?: (stage: "preparing" | "uploading" | "checking") => void;
}): Promise<Outcome> {
  const { kind, parentId, file, limits, onStage } = args;
  const student = kind === "submission_file";
  const maxBytes = limits.maxFileMb * 1048576;
  let converted = false;

  try {
    const category = await categorise(file);
    let body: Blob;
    let mime: "application/pdf" | "image/jpeg";

    if (category === "pdf") {
      if (!limits.mimes.includes("application/pdf")) return fail(typeText(kind));
      body = new Blob([file], { type: "application/pdf" });
      mime = "application/pdf";
    } else if (category === "photo" || category === "heic") {
      // A homework is a PDF, and a photo must be allowed as a JPG after it is saved again.
      if (!student || !limits.mimes.includes("image/jpeg")) return fail(typeText(kind));
      const result = await reencode(file);
      if (!result) {
        return fail(t(category === "heic" ? "student.homework.file_error_heic" : "student.homework.file_error_corrupt"));
      }
      body = result;
      mime = "image/jpeg";
      converted = category === "heic";
    } else {
      return fail(typeText(kind));
    }

    // The limit applies to what we send, so it is checked after compressing.
    if (body.size > maxBytes) return fail(tooLargeText(kind, limits));
    if (body.size === 0) return fail(student ? t("student.homework.file_error_corrupt") : typeText(kind));

    onStage?.("preparing");
    const ticket = await requestUpload({ kind, parentId, mime, size: body.size });
    if (!ticket.ok) return ticket;

    onStage?.("uploading");
    const sent = await createClient()
      .storage.from(ticket.data.bucket)
      .uploadToSignedUrl(ticket.data.path, ticket.data.token, body, {
        cacheControl: "0",
        contentType: mime,
        upsert: false,
      });
    if (sent.error) return fail(interruptedText(kind));

    onStage?.("checking");
    const linked = await finishUpload({ kind, parentId, path: ticket.data.path });
    return converted && linked.ok ? { ...linked, converted: true } : linked;
  } catch {
    return fail(interruptedText(kind));
  }
}
