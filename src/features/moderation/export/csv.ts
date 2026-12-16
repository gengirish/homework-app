import { localStamp } from "../zone";
import { shownText, withheld, type ExportMeta, type ExportRow } from "./shared";

export const CSV_COLUMNS = [
  "message_id",
  "time_utc",
  "time_local",
  "sender",
  "label",
  "type",
  "text",
  "file",
  "file_size_bytes",
  "status",
  "hidden_at_local",
  "hidden_by",
  "hidden_reason",
] as const;

/** A spreadsheet runs a cell that starts with these as a formula, so it gets a leading quote mark (R10.4). */
const RISKY = /^[=+\-@\t\r]/;

export function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (RISKY.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** UTF-8 with a byte-order mark so Excel reads Devanagari and Arabic names, every field quoted. */
export function buildCsv(rows: ExportRow[], meta: ExportMeta): string {
  const lines = [CSV_COLUMNS.map((name) => csvCell(name)).join(",")];
  for (const row of rows) {
    const hide = withheld(row, meta.includeHidden);
    lines.push(
      [
        row.message_id,
        new Date(row.created_at).toISOString(),
        localStamp(row.created_at, meta.zone),
        row.sender_name,
        row.sender_label,
        row.kind,
        shownText(row, meta.includeHidden),
        hide ? "" : row.file_name,
        hide ? "" : row.file_size,
        row.status,
        row.hidden_at ? localStamp(row.hidden_at, meta.zone) : "",
        row.hidden_by_name,
        // A typed reason can hold what was hidden, so it goes only with the original.
        hide ? "" : row.hidden_reason,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
