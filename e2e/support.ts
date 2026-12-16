import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
// These tests make accounts and change passwords. They must never reach a hosted project.
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("The browser tests only run against a local Supabase");
}

export const server = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Everyone in supabase/seed.sql has this password. */
export const password = "messaging-local-1";
const loginDomain = process.env.LOGIN_EMAIL_DOMAIN ?? "login.example.com";

/** The seeded lead, who is the actor for the accounts these tests make. */
export const leadId = "00000000-0000-4000-8000-000000000001";

export type Person = {
  id: string;
  name: string;
  /** The login ID: E.164, and the letter for a shared phone. */
  loginId: string;
  /** As a person would type it with United Kingdom picked. */
  typed: string;
};

/** A person made by a test. `email` is the internal Auth address, which older specs pass to `signIn`. */
export type MadePerson = Person & { email: string };

/** Seeded people (supabase/seed.sql). All numbers are in the reserved +44 7700 900xxx range. */
export const seeded = {
  lead: { id: leadId, name: "Farah Siddiqui", loginId: "+447700900101", typed: "07700 900101" },
  student: {
    id: "00000000-0000-4000-8000-000000000021",
    name: "Riya Kapoor",
    loginId: "+447700900121",
    typed: "07700 900121",
  },
  parent: {
    id: "00000000-0000-4000-8000-000000000031",
    name: "Sunita Kapoor",
    loginId: "+447700900131",
    typed: "07700 900131",
  },
  /** Shares Sunita's phone, with the letter b (M2). */
  sibling: {
    id: "00000000-0000-4000-8000-000000000022",
    name: "Kabir Kapoor",
    loginId: "+447700900131b",
    typed: "07700 900131 b",
  },
  suspended: {
    id: "00000000-0000-4000-8000-000000000013",
    name: "Omar Haddad",
    loginId: "+447700900113",
    typed: "07700 900113",
  },
} satisfies Record<string, Person>;

/** The internal Auth address for a login ID, for tests that go to Auth directly. */
export const loginAddress = (loginId: string) => `${loginId.slice(1)}@${loginDomain}`;

/** Makes a new person, so that tests never change the seeded ones or each other's. */
export async function makePerson(role: "student" | "teacher" | "parent" | "admin", withPassword = password): Promise<MadePerson> {
  const name = `Asha ${role} ${crypto.randomUUID().slice(0, 6)}`;
  // Only 800 numbers are free for tests (+44 7700 900200 to 900999), and people from earlier runs stay
  // until the next db reset, so a random pick can be taken already: pick again.
  let digits = "";
  let loginId = "";
  let user: { id: string } | null = null;
  for (let tries = 0; !user; tries++) {
    digits = String(200 + Math.floor(Math.random() * 800));
    loginId = `+447700900${digits}`;
    const { data, error } = await server.auth.admin.createUser({
      email: loginAddress(loginId),
      password: withPassword,
      email_confirm: true,
    });
    if (error && error.code === "email_exists" && tries < 50) continue;
    if (error) throw error;
    user = data.user;
  }
  const made = await server.rpc("create_user_records", {
    p_actor: leadId,
    p_user_id: user.id,
    p_role: role,
    p_full_name: name,
    p_display_name: name,
    p_is_lead: false,
    p_phone: loginId,
    p_login_suffix: null as unknown as string,
    p_email: null as unknown as string,
  });
  if (made.error) throw made.error;
  return { id: user.id, name, loginId, typed: `07700 900${digits}`, email: loginAddress(loginId) };
}

/** Fills the sign-in form like a person in the United Kingdom, and sends it. */
export async function signIn(
  page: Page,
  who: Person | { typed: string } | string,
  withPassword = password,
  path = "/login",
) {
  // A string is an internal address (digits, letter, domain), as older specs pass it.
  const typed = typeof who === "string" ? `+${who.split("@")[0]}` : who.typed;
  await page.goto(path);
  await page.getByLabel("Country").selectOption("GB");
  await page.getByLabel("Mobile number").fill(typed);
  await page.getByLabel("Password", { exact: true }).fill(withPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  // Wait for the answer: either the page moves on, or the form shows why it did not.
  await Promise.race([
    page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 60_000 }),
    page.locator("main").getByRole("alert").first().waitFor({ timeout: 60_000 }),
    page.locator('main [aria-invalid="true"]').first().waitFor({ timeout: 60_000 }),
  ]);
}

export async function expectNoSidewaysScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBe(0);
}
