import { createClient, type SupabaseClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

// These tests change accounts. They must never reach a hosted project.
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("The API tests only run against a local Supabase");
}

export const password = "homework-local-1";
const id = (n: string) => `00000000-0000-4000-8000-000000000${n}`;
export const people = {
  admin: { id: id("001"), email: "admin@example.com" },
  anil: { id: id("011"), email: "anil@example.com" },
  sunita: { id: id("012"), email: "sunita@example.com" },
  farah: { id: id("013"), email: "farah@example.com" },
  riya: { id: id("021"), email: "parent+riya@example.com" },
  kabir: { id: id("022"), email: "kabir@example.com" },
  isha: { id: id("023"), email: "isha@example.com" },
  dev: { id: id("024"), email: "dev@example.com" },
  om: { id: id("025"), email: "om@example.com" },
  tara: { id: id("026"), email: "parent+tara@example.com" },
} as const;
export const maths = id("201");
export const science = id("202");

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export const server = createClient(url, secretKey, options);
export const anonymous = () => createClient(url, publishableKey, options);

export type SignedIn = { client: SupabaseClient; token: string };

/** Signs in through Supabase Auth, as a browser would, so the token and session are real. */
export async function signIn(person: { email: string }, withPassword = password): Promise<SignedIn> {
  const client = anonymous();
  const { data, error } = await client.auth.signInWithPassword({ email: person.email, password: withPassword });
  if (error) throw error;
  return { client, token: data.session.access_token };
}

/** Sets a password the way the app's server does: approved first, which ends every session. */
export async function setPassword(userId: string, newPassword: string) {
  const approved = await server.rpc("approve_password_change", { p_user_id: userId });
  if (approved.error) throw approved.error;
  const { error } = await server.auth.admin.updateUserById(userId, { password: newPassword });
  if (error) throw error;
}

/** A plain call to Supabase Auth with a user's token, as an attacker would make it. */
export async function authCall(method: string, path: string, body?: unknown, token = publishableKey) {
  const response = await fetch(`${url}/auth/v1/${path}`, {
    method,
    headers: { apikey: publishableKey, authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, text: await response.text() };
}
