/**
 * The page to open after signing in, taken from `?next=`. Only a path on this site is allowed, so
 * a crafted link can't send someone to another site after they type their password.
 * Returns null for anything else.
 */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  // One leading slash: "//host" and "/\host" are read by browsers as another site.
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\") || /[\u0000-\u001f\u007f-\u009f]/.test(value)) return null;
  return value;
}
