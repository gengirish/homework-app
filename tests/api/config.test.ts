import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { publishableKey, url } from "./helpers";

const config = readFileSync("supabase/config.toml", "utf8");

/** The value of a key inside a [section] of config.toml, without comments. */
function setting(section: string, key: string) {
  const start = config.indexOf(`\n[${section}]`);
  if (start < 0) return undefined;
  const rest = config.slice(start + 1);
  const next = rest.slice(1).search(/\n\[/);
  const body = next < 0 ? rest : rest.slice(0, next + 1);
  const line = body.split("\n").find((l) => new RegExp(`^${key}\\s*=`).test(l.trim()));
  return line?.split("=").slice(1).join("=").split("#")[0].trim();
}

describe("the settings that live in supabase/config.toml (section 12)", () => {
  test("G-config-01 sign-ups are off", () => expect(setting("auth", "enable_signup")).toBe("false"));
  test("G-config-02 anonymous sign-ins are off", () => expect(setting("auth", "enable_anonymous_sign_ins")).toBe("false"));
  test("G-config-02 email confirmations are off and the phone provider is off", () => {
    expect(setting("auth.email", "enable_confirmations")).toBe("false");
    expect(setting("auth.sms", "enable_signup")).toBe("false");
  });
  test("G-config-04 only public is exposed", () => expect(setting("api", "schemas")?.replace(/\s/g, "")).toBe('["public"]'));
  test("G-config-08 the access token lasts 10 minutes", () => expect(setting("auth", "jwt_expiry")).toBe("600"));
  test("G-config-15 the minimum password length is 8", () => expect(setting("auth", "minimum_password_length")).toBe("8"));
  test("G-config-12 GraphQL is off or refused", async () => {
    const response = await fetch(`${url}/graphql/v1`, {
      method: "POST",
      headers: { apikey: publishableKey, authorization: `Bearer ${publishableKey}`, "content-type": "application/json" },
      body: JSON.stringify({ query: "{__typename}" }),
    });
    expect(response.ok).toBe(false);
  });
  test("G-config-04 the private, auth, storage and realtime schemas are not exposed by the REST API", async () => {
    for (const schema of ["private", "auth", "storage", "realtime"]) {
      const response = await fetch(`${url}/rest/v1/`, { headers: { apikey: publishableKey, "Accept-Profile": schema } });
      expect(response.ok, schema).toBe(false);
    }
  });
});
