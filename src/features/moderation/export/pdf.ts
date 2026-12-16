import fs from "node:fs";
import path from "node:path";

import PDFDocument from "pdfkit";

import { t } from "@/lib/copy";

import { localStamp } from "../zone";
import { splitRuns, type Script } from "./scripts";
import { shownText, sizeLabel, withheld, type ExportMeta, type ExportRow } from "./shared";

/**
 * The PDF (design.md 12). PDFKit does no font fallback and no line wrapping across fonts, so each text
 * is cut into runs by script, measured with the font of its script, wrapped here, and drawn line by
 * line. That also tells us each line's height, so hidden messages are shaded line by line (R10.9).
 */

const FONT_DIR = ["src", "features", "moderation", "fonts"];
const FILES = {
  sans: "NotoSans-Regular.ttf",
  bold: "NotoSans-Bold.ttf",
  deva: "NotoSansDevanagari-Regular.ttf",
  arab: "NotoSansArabic-Regular.ttf",
} as const;
type FontId = keyof typeof FILES;

let fontBuffers: Record<FontId, Buffer> | undefined;
/** Read once per server process. The path is from the project root, so next.config must trace the folder. */
function loadFonts(): Record<FontId, Buffer> {
  fontBuffers ??= Object.fromEntries(
    (Object.keys(FILES) as FontId[]).map((id) => [id, fs.readFileSync(path.join(process.cwd(), ...FONT_DIR, FILES[id]))]),
  ) as Record<FontId, Buffer>;
  return fontBuffers;
}

const SCRIPT_FONT: Record<Script, FontId> = { latin: "sans", devanagari: "deva", arabic: "arab" };

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_Y = PAGE_H - 34;
const BOTTOM = PAGE_H - 52;

type Seg = { font: FontId; text: string; width: number };
type Line = Seg[];
type Item = { line: Line; size: number; lead: number; shade: boolean; indent: number };

/** `onText` sees every string drawn, so a test can scan the whole file for contact details. */
export async function buildPdf(
  rows: ExportRow[],
  meta: ExportMeta,
  hooks: { onText?: (text: string) => void } = {},
): Promise<Buffer> {
  const fonts = loadFonts();
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
    bufferPages: true,
    info: { Title: t("history.export.pdf_title", { group: meta.groupName }) },
  });
  for (const id of Object.keys(FILES) as FontId[]) doc.registerFont(id, fonts[id]);

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const widths = new Map<string, number>();
  function measure(font: FontId, size: number, text: string): number {
    const key = `${font}|${size}|${text}`;
    let width = widths.get(key);
    if (width === undefined) {
      width = doc.font(font).fontSize(size).widthOfString(text);
      widths.set(key, width);
    }
    return width;
  }

  function runSegs(text: string, size: number, bold: boolean): Seg[] {
    return splitRuns(text).map((run) => {
      const font: FontId = run.script === "latin" && bold ? "bold" : SCRIPT_FONT[run.script];
      return { font, text: run.text, width: measure(font, size, run.text) };
    });
  }

  /** Splits one word into script runs, each with its font and width. A word wider than the line is broken by letters. */
  function wordSegs(word: string, size: number, bold: boolean, max: number): Seg[][] {
    const segs = (text: string): Seg[] => runSegs(text, size, bold);
    const whole = segs(word);
    if (whole.reduce((sum, seg) => sum + seg.width, 0) <= max) return [whole];
    const pieces: Seg[][] = [];
    let current = "";
    for (const char of word) {
      const trial = segs(current + char);
      if (current && trial.reduce((sum, seg) => sum + seg.width, 0) > max) {
        pieces.push(segs(current));
        current = char;
      } else current += char;
    }
    if (current) pieces.push(segs(current));
    return pieces;
  }

  function wrap(text: string, size: number, bold: boolean, width: number): Line[] {
    const lines: Line[] = [];
    for (const paragraph of text.replace(/\t/g, " ").split(/\r\n|\r|\n/)) {
      // Most messages fit on one line: measure the paragraph once instead of word by word.
      const whole = runSegs(paragraph, size, bold);
      if (whole.reduce((sum, seg) => sum + seg.width, 0) <= width) {
        lines.push(whole);
        continue;
      }
      let line: Line = [];
      let used = 0;
      const flush = () => {
        lines.push(line);
        line = [];
        used = 0;
      };
      for (const word of paragraph.split(/ +/).filter(Boolean)) {
        for (const piece of wordSegs(word, size, bold, width)) {
          const w = piece.reduce((sum, seg) => sum + seg.width, 0);
          // The space takes the font of the text before it, so one font runs on unbroken.
          const gapFont: FontId = line.at(-1)?.font ?? "sans";
          const gap = line.length ? measure(gapFont, size, " ") : 0;
          if (line.length && used + gap + w > width) flush();
          if (line.length) {
            line.push({ font: gapFont, text: " ", width: gap });
            used += gap;
          }
          line.push(...piece);
          used += w;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  let y = MARGIN;
  function drawLine(item: Item, fixedY?: number) {
    if (fixedY === undefined && y + item.lead > BOTTOM) {
      doc.addPage();
      y = MARGIN;
    }
    const top = fixedY ?? y;
    if (item.shade) doc.rect(MARGIN, top - 1, CONTENT_W, item.lead).fill("#fbe4e1");
    let x = MARGIN + item.indent;
    doc.fillColor(fixedY === undefined ? "#111827" : "#4b5563");
    // Neighbouring pieces in one font go out as one string, which keeps joined Arabic letters together.
    let i = 0;
    while (i < item.line.length) {
      let text = item.line[i].text;
      const font = item.line[i].font;
      let width = item.line[i].width;
      while (i + 1 < item.line.length && item.line[i + 1].font === font) {
        i += 1;
        text += item.line[i].text;
        width += item.line[i].width;
      }
      hooks.onText?.(text);
      doc.font(font).fontSize(item.size).text(text, x, top, { lineBreak: false });
      x += width;
      i += 1;
    }
    if (fixedY === undefined) y += item.lead;
  }

  const block = (text: string, size: number, opts: { bold?: boolean; shade?: boolean; indent?: number } = {}): Item[] => {
    const indent = opts.indent ?? 0;
    return wrap(text, size, opts.bold ?? false, CONTENT_W - indent - 8).map((line) => ({
      line,
      size,
      lead: size * 1.45,
      shade: opts.shade ?? false,
      indent: indent + 4,
    }));
  };

  // Header block ---------------------------------------------------------------------------------------
  const head: Item[] = [
    ...block(t("history.export.pdf_title", { group: meta.groupName }), 17, { bold: true }),
    ...block(`Group: ${meta.groupName}`, 10),
    ...block(`Subject: ${meta.subject}`, 10),
    ...block(`Class: ${meta.className}`, 10),
    ...block(`Range: ${meta.range}`, 10),
    ...block(`Exported by: ${meta.exportedBy}`, 10),
    ...block(`Exported at: ${meta.exportedAt} UTC, ${localStamp(meta.exportedAt, meta.zone)} ${meta.zone}`, 10),
    ...block(`Time zone: ${meta.zone}. Times in the list are in this zone, from the system clock.`, 10),
    ...block(`Messages: ${rows.length}`, 10),
  ];
  for (const item of head) drawLine(item);
  y += 8;

  // Messages -------------------------------------------------------------------------------------------
  for (const row of rows) {
    const hide = withheld(row, meta.includeHidden);
    const hidden = row.status !== "shown";
    const items: Item[] = [
      ...block(`${localStamp(row.created_at, meta.zone)}   ${row.sender_name}, ${row.sender_label}`, 10, {
        bold: true,
        shade: hidden,
      }),
    ];
    const text = shownText(row, meta.includeHidden);
    if (text) items.push(...block(text, 10, { shade: hidden, indent: 8 }));
    if (row.file_name && !hide) {
      const label = row.kind === "pdf" ? t("file.pdf_label") : t("file.photo_label");
      const size = sizeLabel(row.file_size);
      items.push(...block(`[${label}: ${row.file_name}${size ? `, ${size}` : ""}]`, 9, { shade: hidden, indent: 8 }));
    }
    if (hidden) {
      const by = row.hidden_by_name ? ` by ${row.hidden_by_name}` : "";
      const when = row.hidden_at ? ` on ${localStamp(row.hidden_at, meta.zone)}` : "";
      const why = !hide && row.hidden_reason ? ` Reason: ${row.hidden_reason}` : "";
      items.push(...block(`${t("history.export.hidden_label")}${by}${when}.${why}`, 9, { shade: true, indent: 8 }));
    }
    const total = items.reduce((sum, item) => sum + item.lead, 0);
    // A short message stays whole on one page.
    if (y + total > BOTTOM && total < 160) {
      doc.addPage();
      y = MARGIN;
    }
    for (const item of items) drawLine(item);
    y += 7;
  }
  if (rows.length === 0) for (const item of block(t("history.export.err_empty"), 10)) drawLine(item);

  // Footers: page numbers and the made-by line, on every page -------------------------------------------
  const range = doc.bufferedPageRange();
  const made = wrap(t("history.export.pdf_footer", { time: localStamp(meta.exportedAt, meta.zone), admin: meta.exportedBy }), 8, false, CONTENT_W - 80)[0];
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(range.start + i);
    drawLine({ line: made, size: 8, lead: 0, shade: false, indent: 0 }, FOOTER_Y);
    const label = `Page ${i + 1} of ${range.count}`;
    hooks.onText?.(label);
    doc.font("sans").fontSize(8).text(label, PAGE_W - MARGIN - measure("sans", 8, label), FOOTER_Y, { lineBreak: false });
  }
  doc.end();
  return finished;
}
