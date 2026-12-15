import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/** Every folder under src/app is a route (route groups and private folders aside). */
function routes(dir: string, base = ""): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (!statSync(join(dir, name)).isDirectory()) return [];
    const path = /^\(.*\)$/.test(name) ? base : `${base}/${name}`;
    return [path, ...routes(join(dir, name), path)];
  });
}

describe("routes", () => {
  it("has no sign-up, invitation, reset or email-link route (R1.6)", () => {
    // Admin screens may confirm and reset for someone else; nothing outside /admin may.
    const found = routes(__dirname).filter(
      (path) =>
        !path.startsWith("/admin/") &&
        /sign-?up|register|invit|forgot|reset|recover|set-password|confirm|magic|otp/i.test(path),
    );
    expect(found).toEqual([]);
  });

  it("has the sign-in, paused and profile pages", () => {
    const all = routes(__dirname);
    expect(all).toEqual(expect.arrayContaining(["/login", "/account-paused", "/profile"]));
  });
});
