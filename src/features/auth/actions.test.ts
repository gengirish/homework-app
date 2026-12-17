import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

class Redirected extends Error {
  constructor(public url: string) {
    super(url);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirected(url);
  },
}));

const cookieSet = vi.fn();
const cookieHas = vi.fn();
vi.mock("next/headers", () => ({ cookies: async () => ({ set: cookieSet, has: cookieHas }) }));

const requireRole = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  homePath: { admin: "/admin", teacher: "/chat", student: "/chat", parent: "/chat" },
  requireRole: (...roles: string[]) => requireRole(...roles),
}));
vi.mock("@/lib/server-env", () => ({ loginEmailDomain: () => "login.example.com" }));

const rpc = vi.fn();
const updateUserById = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc, auth: { admin: { updateUserById } } }),
}));

const signInWithPassword = vi.fn();
const signOut = vi.fn();
const createAuthClient = vi.fn(async () => ({ signInWithPassword, signOut }));
const oneOffSignIn = vi.fn();
vi.mock("@/lib/supabase/auth", () => ({
  createAuthClient: () => createAuthClient(),
  createOneOffAuthClient: async () => ({ signInWithPassword: oneOffSignIn }),
}));

const readAccountWithToken = vi.fn();
vi.mock("./read-account", () => ({ readAccountWithToken: (token: string) => readAccountWithToken(token) }));

import { changePassword, signIn } from "./actions";

const wrongPassword = { code: "invalid_credentials", status: 400 };
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};
const login = (extra: Record<string, string> = {}) =>
  form({ country: "GB", phone: "07700 900 123", password: "mango-4821", ...extra });
const account = (extra: Record<string, unknown> = {}) => ({
  id: "u1",
  role: "student",
  status: "active",
  is_lead: false,
  full_name: "Riya Kapoor",
  display_name: "Riya K.",
  login_id: "+447700900123",
  ...extra,
});
const redirectedTo = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Redirected) return error.url;
    throw error;
  }
  return null;
};

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SUPABASE_SECRET_KEY = "test-secret-key";
  rpc.mockResolvedValue({ data: false, error: null });
  signInWithPassword.mockResolvedValue({ data: { session: { access_token: "token" } }, error: null });
  readAccountWithToken.mockResolvedValue(account());
  cookieHas.mockReturnValue(true);
});

describe("signIn", () => {
  it("normalises the number and builds the internal address", async () => {
    await redirectedTo(signIn(null, login({ phone: "07700 900 123 B" })));
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "447700900123b@login.example.com",
      password: "mango-4821",
    });
    // The same person typing +44 and no letter reaches the other address, not this one.
    signInWithPassword.mockClear();
    await redirectedTo(signIn(null, login({ phone: "+44 7700 900123" })));
    expect(signInWithPassword).toHaveBeenCalledWith(expect.objectContaining({ email: "447700900123@login.example.com" }));
  });

  it("gives the same answer for a wrong number and a wrong password", async () => {
    signInWithPassword.mockResolvedValue({ data: { session: null }, error: wrongPassword });
    const unknownNumber = await signIn(null, login({ phone: "07700 900 999" }));
    const badPassword = await signIn(null, login());
    expect(unknownNumber).toEqual(badPassword);
    expect(badPassword).toMatchObject({ ok: false, message: expect.stringContaining("could not sign you in") });
    // Both are counted against an HMAC of the login ID: 64 hex characters, never the number.
    const keys = rpc.mock.calls.filter(([name]) => name === "note_sign_in_failure").map(([, args]) => args.p_key);
    expect(keys).toHaveLength(2);
    for (const key of keys) expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(keys[0]).not.toBe(keys[1]);
    expect(JSON.stringify(rpc.mock.calls)).not.toContain("7700900");
  });

  it("refuses a blocked login ID without calling Auth", async () => {
    rpc.mockImplementation(async (name: string) => ({ data: name === "sign_in_blocked", error: null }));
    const result = await signIn(null, login());
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("too many tries") });
    expect(createAuthClient).not.toHaveBeenCalled();
    expect(signInWithPassword).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalledWith("note_sign_in_failure", expect.anything());
  });

  it("sends a paused account to the paused page only after the right password", async () => {
    readAccountWithToken.mockResolvedValue(account({ status: "suspended" }));
    expect(await redirectedTo(signIn(null, login()))).toBe("/account-paused");

    // With a wrong password the person is told nothing about the account.
    readAccountWithToken.mockClear();
    signInWithPassword.mockResolvedValue({ data: { session: null }, error: wrongPassword });
    const result = await signIn(null, login());
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("could not sign you in") });
    expect(readAccountWithToken).not.toHaveBeenCalled();
  });

  it("sends a first-time member to the notifications screen and sets the cookie once", async () => {
    cookieHas.mockReturnValue(false);
    for (const role of ["teacher", "student", "parent"]) {
      cookieSet.mockClear();
      readAccountWithToken.mockResolvedValue(account({ role }));
      expect(await redirectedTo(signIn(null, login()))).toBe("/notifications?first=1");
      expect(cookieSet).toHaveBeenCalledWith(
        "cc_onboarded",
        "1",
        expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 400 * 24 * 60 * 60 }),
      );
    }
  });

  it("sends a returning member home, honours a safe next, and never sends an admin to the screen", async () => {
    expect(await redirectedTo(signIn(null, login()))).toBe("/chat");
    expect(cookieSet).not.toHaveBeenCalled();
    cookieHas.mockReturnValue(false);
    expect(await redirectedTo(signIn(null, login({ next: "/chat/abc" })))).toBe("/chat/abc");
    readAccountWithToken.mockResolvedValue(account({ role: "admin" }));
    expect(await redirectedTo(signIn(null, login()))).toBe("/admin");
    expect(cookieSet).not.toHaveBeenCalled();
  });

  it("still sends a paused first-time account to the paused page", async () => {
    cookieHas.mockReturnValue(false);
    readAccountWithToken.mockResolvedValue(account({ status: "suspended" }));
    expect(await redirectedTo(signIn(null, login()))).toBe("/account-paused");
    expect(cookieSet).not.toHaveBeenCalled();
  });

  it("opens the person's home, or a safe ?next= path", async () => {
    expect(await redirectedTo(signIn(null, login()))).toBe("/chat");
    expect(await redirectedTo(signIn(null, login({ next: "/chat/abc" })))).toBe("/chat/abc");
    expect(await redirectedTo(signIn(null, login({ next: "//evil.example.com" })))).toBe("/chat");
    readAccountWithToken.mockResolvedValue(account({ role: "admin" }));
    expect(await redirectedTo(signIn(null, login()))).toBe("/admin");
  });

  it("signs out again when the login has no profile", async () => {
    readAccountWithToken.mockResolvedValue(null);
    const result = await signIn(null, login());
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("could not sign you in") });
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("marks a number that can't be a phone number, and asks for the password", async () => {
    expect(await signIn(null, login({ phone: "12" }))).toMatchObject({ ok: false, fields: { phone: expect.any(String) } });
    expect(await signIn(null, login({ password: "" }))).toMatchObject({ ok: false, fields: { password: expect.any(String) } });
    expect(createAuthClient).not.toHaveBeenCalled();
  });
});

describe("changePassword", () => {
  const change = (password: string, current = "messaging-local-1") =>
    form({ current, password, repeat: password });

  beforeEach(() => {
    oneOffSignIn.mockResolvedValue({ data: {}, error: null });
    updateUserById.mockResolvedValue({ error: null });
    requireRole.mockResolvedValue(account());
  });

  it("asks an admin for 12 characters and changes nothing when it is shorter", async () => {
    requireRole.mockResolvedValue(account({ role: "admin" }));
    const result = await changePassword(null, change("eleven-char"));
    expect(result).toMatchObject({ ok: false, fields: { password: expect.stringContaining("12 characters") } });
    expect(rpc).not.toHaveBeenCalledWith("approve_password_change", expect.anything());
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it("accepts 12 characters for an admin and 8 for anyone else", async () => {
    requireRole.mockResolvedValue(account({ role: "admin" }));
    expect(await changePassword(null, change("twelve-chars"))).toEqual({ ok: true, data: undefined });
    requireRole.mockResolvedValue(account());
    expect(await changePassword(null, change("eight-ch"))).toEqual({ ok: true, data: undefined });
  });

  it("says so when the current password is wrong, before approving anything", async () => {
    oneOffSignIn.mockResolvedValue({ data: {}, error: wrongPassword });
    const result = await changePassword(null, change("a-new-password"));
    expect(result).toMatchObject({ ok: false, fields: { current: expect.stringContaining("not your current password") } });
    expect(rpc).not.toHaveBeenCalledWith("approve_password_change", expect.anything());
  });

  it("signs this device in again with the new password", async () => {
    await changePassword(null, change("a-new-password"));
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "447700900123@login.example.com",
      password: "a-new-password",
    });
  });
});
