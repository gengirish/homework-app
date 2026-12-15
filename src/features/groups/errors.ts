import { errorCode, errorText } from "@/lib/errors";
import type { ErrorCode } from "@/lib/contracts/result";
import { t, type MessageKey } from "@/lib/copy";

type DatabaseError = { code?: string; message: string };

/**
 * The text for a failed call: the function's own code if it raised one (with this screen's wording
 * in `overrides`), otherwise the screen's own "could not" sentence. Never the raw message.
 */
export function failText(
  error: DatabaseError,
  fallback: MessageKey,
  overrides: Partial<Record<ErrorCode, MessageKey>> = {},
): string {
  return errorCode(error) ? errorText(error, overrides) : t(fallback);
}
