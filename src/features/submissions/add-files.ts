import { t } from "@/lib/copy";

export type Item = {
  key: number;
  /** Shown only in this browser while it is uploading: the name is never stored. */
  name: string;
  file: File;
  status: "waiting" | "uploading" | "failed";
  message?: string;
  /** Turned away for the limit before any upload, so trying again cannot help. */
  refused?: boolean;
};

type Outcome = { ok: true } | { ok: false; message: string };

/**
 * Splits a pick into what fits and what does not, before anything is uploaded. Files beyond the
 * limit are refused with the plain text and the rest go on in the order they were chosen.
 */
export function planPick(
  files: File[],
  alreadyAdded: number,
  maxFiles: number,
  firstKey: number,
): { items: Item[]; refused: Item[] } {
  const room = Math.max(0, maxFiles - alreadyAdded);
  const items = files.map<Item>((file, i) => ({ key: firstKey + i, name: file.name, file, status: "waiting" }));
  const message = t("student.homework.error_too_many_files", { max_count: maxFiles });
  return {
    items: items.slice(0, room),
    refused: items.slice(room).map((item) => ({ ...item, status: "failed", message, refused: true })),
  };
}

/**
 * One at a time, in order: phones have little memory, and the order is the page order. A failure
 * is kept against its file and the rest carry on (R6.8). `upload` never throws.
 */
export async function uploadInOrder(
  items: Item[],
  upload: (file: File) => Promise<Outcome>,
  onChange: (key: number, patch: Partial<Item> | null) => void,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<void> {
  for (const [index, item] of items.entries()) {
    onProgress(index + 1, items.length);
    onChange(item.key, { status: "uploading", message: undefined });
    let outcome: Outcome;
    try {
      outcome = await upload(item.file);
    } catch {
      outcome = { ok: false, message: t("student.homework.upload_interrupted") };
    }
    // null removes the item: an added file now shows in the server's list.
    onChange(item.key, outcome.ok ? null : { status: "failed", message: outcome.message });
  }
}
