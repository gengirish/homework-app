import { messages } from "./messages";

export type MessageKey = keyof typeof messages;

/** Looks up a text from docs/copy/ui-copy.md and fills in its {braces}. */
export function t(key: MessageKey, values: Record<string, string | number> = {}): string {
  return messages[key].replace(/\{([a-z0-9_]+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}
