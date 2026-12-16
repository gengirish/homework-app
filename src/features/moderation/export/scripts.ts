export type Script = "latin" | "devanagari" | "arabic";
export type Run = { script: Script; text: string };

function scriptOf(code: number): Script | null {
  if ((code >= 0x0900 && code <= 0x097f) || (code >= 0xa8e0 && code <= 0xa8ff) || (code >= 0x1cd0 && code <= 0x1cff))
    return "devanagari";
  if (
    (code >= 0x0600 && code <= 0x06ff) ||
    (code >= 0x0750 && code <= 0x077f) ||
    (code >= 0x08a0 && code <= 0x08ff) ||
    (code >= 0xfb50 && code <= 0xfdff) ||
    (code >= 0xfe70 && code <= 0xfeff)
  )
    return "arabic";
  // Letters of any other script go to the Latin font, which has Latin, Greek and Cyrillic.
  if (/\p{L}|\p{M}/u.test(String.fromCodePoint(code))) return "latin";
  return null;
}

/**
 * PDFKit does no font fallback, so a text is cut into runs by script. Spaces, digits and punctuation
 * carry no script of their own and stay with the run before them (or the one after, at the start).
 * Zero-width joiners stay with their neighbours, so Devanagari conjuncts and Arabic joins survive.
 */
export function splitRuns(text: string): Run[] {
  const runs: Run[] = [];
  let pending = "";
  for (const char of text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")) {
    const own = scriptOf(char.codePointAt(0)!);
    const last = runs.at(-1);
    if (char === "\u200D" || char === "\u200C") {
      if (pending || !last) pending += char;
      else last.text += char;
      continue;
    }
    if (own === null) {
      pending += char;
      continue;
    }
    if (last && last.script === own) last.text += pending + char;
    // Neutrals after Arabic go with what follows, so a comma or space doesn't end up inside right-to-left text.
    else if (last && last.script !== "arabic") {
      last.text += pending;
      runs.push({ script: own, text: char });
    } else runs.push({ script: own, text: pending + char });
    pending = "";
  }
  if (pending) {
    const last = runs.at(-1);
    if (last) last.text += pending;
    else runs.push({ script: "latin", text: pending });
  }
  return runs;
}
