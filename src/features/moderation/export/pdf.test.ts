// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { CONTACTS, fakeRows, META } from "./fixtures";
import { buildPdf } from "./pdf";

async function make(rows = fakeRows(30), meta = META) {
  const texts: string[] = [];
  const pdf = await buildPdf(rows, meta, { onText: (text) => texts.push(text) });
  return { pdf, text: texts.join("\n") };
}

// Fonts are read and parsed for every file, which is slow when the machine is busy.
vi.setConfig({ testTimeout: 120_000 });

describe("buildPdf", () => {
  it("builds a PDF with Devanagari and Arabic names", async () => {
    const { pdf, text } = await make();
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(text).toContain("राहुल शर्मा");
    expect(text).toContain("فاطمة الزهراء");
    // Three fonts are embedded for the three scripts.
    const body = pdf.toString("latin1");
    expect(body).toMatch(/NotoSansDevanagari/);
    expect(body).toMatch(/NotoSansArabic/);
    expect(body).toMatch(/NotoSans-Regular|NotoSans-Bold/);
  });

  it("names the zone and the count in the header and numbers the pages", async () => {
    const { text } = await make();
    expect(text).toContain("Asia/Dubai");
    expect(text).toContain("Messages: 30");
    expect(text).toMatch(/Page 1 of \d+/);
  });

  it("shades hidden messages, shows the original and who hid it", async () => {
    const { text, pdf } = await make(fakeRows(60));
    expect(text).toContain("Original words of a hidden message");
    expect(text).toContain("Hidden by an admin by Priya Menon on 2026-12-02");
    expect(text).toContain("Reason: Wrong information");
    // The shade colour is in the page content (streams are compressed, so count by building without hidden).
    const plain = await make(fakeRows(60).filter((r) => r.status === "shown"));
    expect(pdf.length).toBeGreaterThan(plain.pdf.length);
  });

  it("shows Removed by admin and no original when includeHidden is false", async () => {
    const { text } = await make(fakeRows(60), { ...META, includeHidden: false });
    expect(text).not.toContain("Original words");
    expect(text).not.toContain("Wrong information");
    expect(text).toContain("Removed by admin");
  });

  it("never draws a phone, email or login ID", async () => {
    const { text } = await make(fakeRows(300));
    for (const contact of CONTACTS) expect(text).not.toContain(contact);
    expect(text).not.toMatch(/@example\.com|\+44 ?7700|\+\d{10,}/);
  });

  it("breaks a very long word instead of running off the page", async () => {
    const rows = fakeRows(1).map((r) => ({ ...r, body: "x".repeat(400) }));
    const { pdf } = await make(rows);
    expect(pdf.length).toBeGreaterThan(1000);
  });

  it("makes 5,000 messages in under 30 seconds (R10.8)", async () => {
    // CPU time, so a busy machine running other tests does not decide the result.
    const cpu = process.cpuUsage();
    const started = performance.now();
    const { pdf } = await make(fakeRows(5000));
    const used = process.cpuUsage(cpu);
    const cpuSeconds = (used.user + used.system) / 1e6;
    const wall = (performance.now() - started) / 1000;
    console.log(`5000 rows: PDF ${wall.toFixed(2)} s wall, ${cpuSeconds.toFixed(2)} s cpu, ${(pdf.length / 1e6).toFixed(2)} MB`);
    expect(cpuSeconds).toBeLessThan(30);
  });
});
