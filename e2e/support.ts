import { expect, test, type Page } from "@playwright/test";
import { createClient, isAuthRetryableFetchError } from "@supabase/supabase-js";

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

/**
 * Test people get numbers from the 800 left free in the reserved range (+44 7700 900200 to 900999).
 * Each spec file owns 100 of them: half for each project, and within that half, 25 for the first try
 * and 25 for the retry. So files, projects and retries running at once never pick the same number.
 * A new spec file that makes people needs a block here (at most 8).
 */
const specBlocks: Record<string, number> = { "auth.spec.ts": 0, "pwa.spec.ts": 1, "smoke.spec.ts": 2, "messaging.spec.ts": 3 };
const projectOffsets: Record<string, number> = { phone: 0, desktop: 50 };
const madeInSlot = new Map<string, number>();

/** Makes a new person, so that tests never change the seeded ones or each other's. */
export async function makePerson(role: "student" | "teacher" | "parent" | "admin", withPassword = password): Promise<MadePerson> {
  const name = `Asha ${role} ${crypto.randomUUID().slice(0, 6)}`;
  const info = test.info();
  const file = info.file.split(/[\\/]/).pop() ?? "";
  const block = specBlocks[file];
  const offset = projectOffsets[info.project.name];
  if (block === undefined) throw new Error(`Give ${file} a block of login numbers in e2e/support.ts`);
  if (offset === undefined) throw new Error(`Give the ${info.project.name} project an offset in e2e/support.ts`);
  const slot = `${file}:${info.project.name}:${Math.min(info.retry, 1)}`;
  const start = 200 + block * 100 + offset + Math.min(info.retry, 1) * 25;
  // A number in this file's own slot can still be taken: by people from a run before the last db reset,
  // by tests before a failure (the worker that takes over after a failure starts counting again), or by
  // another worker running a copy of this file at the same time (--repeat-each). Then step on to the next
  // number in the slot.
  const create = (address: string) =>
    server.auth.admin.createUser({ email: address, password: withPassword, email_confirm: true });
  let digits = "";
  let loginId = "";
  let user: { id: string } | null = null;
  for (let n = madeInSlot.get(slot) ?? 0; !user; n++) {
    if (n >= 25) throw new Error(`${slot} has used all 25 of its login numbers. Run pnpm db:reset.`);
    madeInSlot.set(slot, n + 1);
    digits = String(start + n);
    loginId = `+447700900${digits}`;
    let { data, error } = await create(loginAddress(loginId));
    // Two workers asking for the same number at the same moment: Auth answers the loser with a 500
    // ("Database error creating new user"), not email_exists. Ask once more: a number that is now taken
    // says so. A real server fault fails again and is thrown.
    if (isAuthRetryableFetchError(error)) ({ data, error } = await create(loginAddress(loginId)));
    if (error?.code === "email_exists") continue;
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

/**
 * Fills the sign-in form like a person in the United Kingdom, and sends it. Unless `firstVisit`, the
 * browser already has the cookie a first sign-in leaves (cc_onboarded, R12.2), so members land at home
 * as on a phone they have used before.
 */
export async function signIn(
  page: Page,
  who: Person | { typed: string } | string,
  withPassword = password,
  path = "/login",
  firstVisit = false,
) {
  // A string is an internal address (digits, letter, domain), as older specs pass it.
  const typed = typeof who === "string" ? `+${who.split("@")[0]}` : who.typed;
  await page.goto(path);
  if (!firstVisit) await page.context().addCookies([{ name: "cc_onboarded", value: "1", url: page.url() }]);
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
