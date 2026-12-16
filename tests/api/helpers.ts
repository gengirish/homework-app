import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { expect } from "vitest";

process.loadEnvFile(".env.local");

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;
export const loginDomain = process.env.LOGIN_EMAIL_DOMAIN ?? "login.example.com";

// These tests change accounts. They must never reach a hosted project.
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("The API tests only run against a local Supabase");
}

/** Everyone in supabase/seed.sql has this password. */
export const password = "messaging-local-1";

const id = (n: string) => `00000000-0000-4000-8000-000000000${n}`;
const person = (n: string, name: string, phone: string, suffix = "", email: string | null = null) => ({
  id: id(n),
  name,
  phone,
  suffix,
  contactEmail: email,
  /** The internal address Supabase Auth knows: the login ID (phone digits + letter) on the login domain. */
  email: `${phone.slice(1)}${suffix}@${loginDomain}`,
});

/** The invented cast of supabase/seed.sql (matrix section 2). */
export const people = {
  lead: person("001", "Farah Siddiqui", "+447700900101", "", "farah@example.com"),
  lead2: person("002", "Hamid Rahman", "+447700900102"),
  coordinator: person("003", "Kavya Menon", "+447700900103", "", "kavya@example.com"),
  teacher: person("011", "Daniel Okafor", "+447700900111"),
  otherTeacher: person("012", "Asha Rao", "+447700900112"),
  suspendedTeacher: person("013", "Omar Haddad", "+447700900113"),
  student: person("021", "Riya Kapoor", "+447700900121"),
  sibling: person("022", "Kabir Kapoor", "+447700900131", "b"),
  otherStudent: person("023", "Aarav Shah", "+447700900123"),
  removedStudent: person("024", "Leo Fernandes", "+447700900124"),
  archivedStudent: person("025", "Mira Iyer", "+447700900125"),
  parent: person("031", "Sunita Kapoor", "+447700900131", "", "sunita@example.com"),
  deactivatedParent: person("032", "Grace Liu", "+447700900132"),
  otherParent: person("033", "Ravi Shah", "+447700900133"),
} as const;
export type Person = { id: string; email: string; phone: string; name: string };

export const groups = {
  physics: id("0c1"),
  chemistry: id("0c2"),
  revision: id("0c3"),
  archived: id("0c4"),
};
export const subjectPhysics = id("0a1");
export const classYear10 = id("0ba");

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export const server = createClient(url, secretKey, options);
export const anonymous = () => createClient(url, publishableKey, options);

export type SignedIn = { client: SupabaseClient; token: string; userId: string };

/** Signs in through Supabase Auth with a login ID's internal address, as the app's server does, so the token and session are real. */
export async function signIn(who: { email: string }, withPassword = password): Promise<SignedIn> {
  const client = anonymous();
  const { data, error } = await client.auth.signInWithPassword({ email: who.email, password: withPassword });
  if (error) throw error;
  return { client, token: data.session.access_token, userId: data.user.id };
}

/** A plain call to Supabase Auth, as an attacker would make it. */
export async function authCall(method: string, path: string, body?: unknown, token = publishableKey) {
  const response = await fetch(`${url}/auth/v1/${path}`, {
    method,
    headers: { apikey: publishableKey, authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, text: await response.text() };
}

/** A plain call to the REST API with a person's token. */
export async function rest(path: string, token = publishableKey, init: RequestInit = {}) {
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: publishableKey, authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
  });
  return { status: response.status, text: await response.text() };
}

/**
 * Each test file makes people only from its own block of 1,000 login numbers (+44 7700 9B1000 + n for block B),
 * so two files can never pick the same one. A new test file that makes people needs a block here.
 * These numbers stay clear of the seeded cast (+44 7700 900xxx) and the browser tests (+44 7700 900200 to 900999).
 */
const numberBlocks: Record<string, number> = {
  "auth.test.ts": 1,
  "realtime.test.ts": 2,
  "leaks.test.ts": 3,
  "storage.test.ts": 4,
  "config.test.ts": 5,
};
const madeInFile = new Map<string, number>();

/** The next unused login number for the test file that is running. Throws when the file has no block or has used it up. */
function nextPhone() {
  const testPath = expect.getState().testPath ?? "";
  const file = testPath.split(/[\\/]/).pop() ?? "";
  const block = numberBlocks[file];
  if (block === undefined) throw new Error(`Give ${file || "this test file"} a block of login numbers in tests/api/helpers.ts`);
  const n = madeInFile.get(file) ?? 0;
  if (n >= 1000) throw new Error(`${file} has used all 1,000 of its login numbers`);
  madeInFile.set(file, n + 1);
  return `+4477009${10000 + block * 1000 + n}`;
}

/** Makes a new invented person through the same two steps the app's accounts module uses, and returns their login. */
export async function makePerson(role: "student" | "teacher" | "parent", name: string, lead: string = people.lead.id) {
  const phone = nextPhone();
  const email = `${phone.slice(1)}@${loginDomain}`;
  const made = await server.auth.admin.createUser({ email, password, email_confirm: true });
  if (made.error) throw made.error;
  const userId = made.data.user.id;
  const records = await server.rpc("create_user_records", {
    p_actor: lead,
    p_user_id: userId,
    p_role: role,
    p_full_name: name,
    p_display_name: name.split(" ")[0] + " " + (name.split(" ")[1]?.[0] ?? "X") + ".",
    p_is_lead: false,
    p_phone: phone,
    p_login_suffix: null,
    p_email: null,
  });
  if (records.error) {
    await server.auth.admin.deleteUser(userId);
    throw records.error;
  }
  return { id: userId, email, phone, name };
}

/** Makes a group as the lead and adds the people. Returns the group id. */
export async function makeGroup(name: string, members: string[]) {
  const lead = await signIn(people.lead);
  const created = await lead.client.rpc("create_group", { p_name: `${name} ${crypto.randomUUID().slice(0, 8)}`,p_subject_id: subjectPhysics, p_class_id: classYear10 });
  if (created.error) throw created.error;
  const groupId = created.data as string;
  if (members.length) {
    const added = await lead.client.rpc("add_members", { p_group_id: groupId, p_person_ids: members });
    if (added.error) throw added.error;
  }
  return { groupId, lead };
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Every phone, email and login ID in the cast, in the forms a leak could take. */
export function contactValues(except: Person[] = []) {
  const skip = new Set(except.map((p) => p.id));
  const values: string[] = [];
  for (const p of Object.values(people)) {
    if (skip.has(p.id)) continue;
    values.push(p.phone, p.phone.slice(1), p.email);
    if (p.contactEmail) values.push(p.contactEmail);
  }
  return values;
}

export type Listener = { channel: RealtimeChannel; client: SupabaseClient; events: unknown[]; status: Promise<string>; close: () => Promise<void> };

/** Joins a Realtime topic as a person. `status` resolves to SUBSCRIBED, CHANNEL_ERROR, TIMED_OUT or CLOSED. */
export async function listen(who: SignedIn, topic: string, config: { private?: boolean } = { private: true }): Promise<Listener> {
  const client = anonymous();
  await client.realtime.setAuth(who.token);
  const events: unknown[] = [];
  const channel = client.channel(topic, { config: { private: config.private ?? true } });
  channel.on("broadcast", { event: "*" }, (message) => events.push(message));
  const status = new Promise<string>((resolve) => {
    channel.subscribe((s) => {
      if (s !== "CLOSED" || events.length === 0) resolve(s);
    });
    setTimeout(() => resolve("TIMED_OUT"), 8000);
  });
  return {
    channel,
    client,
    events,
    status,
    close: async () => {
      await client.removeChannel(channel);
      await client.realtime.disconnect();
    },
  };
}
