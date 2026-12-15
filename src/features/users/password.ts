import { WORDS } from "./words";

/** A whole number from 0 up to but not including `max`, with no bias, from the browser's or server's secure random source. */
function randomBelow(max: number): number {
  // Throw away the top slice that would make small numbers likelier.
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
}

/** An easy password for a new or reset account: a plain word, a dash and four digits, such as mango-4821. */
export function suggestPassword(): string {
  const word = WORDS[randomBelow(WORDS.length)];
  const digits = String(randomBelow(10_000)).padStart(4, "0");
  return `${word}-${digits}`;
}

/**
 * A longer one for admins, who need 12 characters (M1): three words and four digits, such as
 * mango-river-lion-4821.
 */
export function suggestAdminPassword(): string {
  const words = [0, 1, 2].map(() => WORDS[randomBelow(WORDS.length)]);
  const digits = String(randomBelow(10_000)).padStart(4, "0");
  return `${words.join("-")}-${digits}`;
}
