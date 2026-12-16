import type { ExportMeta, ExportRow } from "./shared";

/** Invented people only. The contacts are what must never reach a file (rule 2). */
export const CONTACTS = ["+44 7700 900123", "+447700900124", "+447700900125b", "riya.parent@example.com", "login.riya@login.example.com"];

export const META: ExportMeta = {
  groupName: "Year 10 A Maths",
  subject: "Maths",
  className: "Year 10 A",
  range: "All messages",
  exportedBy: "Priya Menon",
  exportedAt: "2026-12-16T10:00:00.000Z",
  zone: "Asia/Dubai",
  includeHidden: true,
};

const NAMES = ["Anil Kumar", "राहुल शर्मा", "فاطمة الزهراء", "Sunita Sharma", "Aarav Patel"];

export function fakeRows(count: number): ExportRow[] {
  return Array.from({ length: count }, (_, i) => {
    const hidden = i % 50 === 7;
    const file = i % 40 === 3;
    return {
      message_id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      created_at: new Date(Date.UTC(2026, 11, 1) + i * 60_000).toISOString(),
      sender_name: NAMES[i % NAMES.length],
      sender_label: i % 5 === 0 ? "Teacher" : "Parent of Riya",
      kind: file ? "pdf" : "text",
      body: hidden
        ? "Original words of a hidden message, to be shaded in the file."
        : i % 11 === 0
          ? `नमस्ते class, the homework is on page ${i}. مرحبا بكم`
          : `Message number ${i}: please read chapter ${i % 9} before Monday and bring your notes.`,
      file_name: file ? `pdf-${String(i).padStart(8, "0")}.pdf` : null,
      file_size: file ? 245760 : null,
      status: hidden ? "hidden" : "shown",
      hidden_at: hidden ? new Date(Date.UTC(2026, 11, 2)).toISOString() : null,
      hidden_by_name: hidden ? "Priya Menon" : null,
      hidden_reason: hidden ? "Wrong information" : null,
    };
  });
}
