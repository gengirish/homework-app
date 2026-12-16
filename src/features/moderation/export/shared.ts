import { t } from "@/lib/copy";

/** One row of export_group(). No column holds a phone, email or login ID (R10.3). */
export type ExportRow = {
  message_id: string;
  created_at: string;
  sender_name: string;
  sender_label: string;
  kind: string;
  body: string | null;
  file_name: string | null;
  file_size: number | null;
  status: string;
  hidden_at: string | null;
  hidden_by_name: string | null;
  hidden_reason: string | null;
};

export type ExportMeta = {
  groupName: string;
  subject: string;
  className: string;
  /** "All messages" or "2026-12-01 to 2026-12-14". */
  range: string;
  exportedBy: string;
  exportedAt: string;
  zone: string;
  includeHidden: boolean;
};

/** True when the original words and file must not appear: erased, or hidden with includeHidden off. */
export function withheld(row: ExportRow, includeHidden: boolean): boolean {
  return row.status === "erased" || (row.status === "hidden" && !includeHidden);
}

/** The words of a message as the file shows them. */
export function shownText(row: ExportRow, includeHidden: boolean): string {
  return withheld(row, includeHidden) ? t("history.export.removed_label") : (row.body ?? "");
}

export function sizeLabel(bytes: number | null): string {
  if (bytes === null) return "";
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

/** An ASCII name for the file: group-{slug}-{yyyy-mm-dd}.{ext}. */
export function exportFileName(groupName: string, day: string, ext: "csv" | "pdf"): string {
  const slug =
    groupName
      .normalize("NFKD")
      .replace(/[^\x00-\x7f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "group";
  return `group-${slug}-${day}.${ext}`;
}
