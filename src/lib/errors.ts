import { t, type MessageKey } from "@/lib/copy";
import { errorKeys, type ErrorCode } from "@/lib/contracts/result";

type DatabaseError = { code?: string; message: string };

/** The short code a database function raised, or null if this is some other error. */
export function errorCode(error: DatabaseError): ErrorCode | null {
  if (error.code !== "P0001") return null;
  const code = error.message.split(":")[0];
  return code in errorKeys ? (code as ErrorCode) : null;
}

/**
 * The text to show for a database error. Pass `overrides` where a screen has its own wording.
 * Never show `error.message` itself.
 */
export function errorText(
  error: DatabaseError,
  overrides: Partial<Record<ErrorCode, MessageKey>> = {},
  values: Record<string, string | number> = {},
): string {
  const code = errorCode(error);
  return t(code ? (overrides[code] ?? errorKeys[code]) : "common.error_generic", values);
}
