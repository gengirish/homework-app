import { beforeEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/copy";

class Redirect extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

const mocks = vi.hoisted(() => ({
  authClient: {
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    resetPasswordForEmail: vi.fn(),
  },
  stateless: { signInWithPassword: vi.fn(), verifyOtp: vi.fn(), rpc: vi.fn() },
  admin: { updateUserById: vi.fn(), signOut: vi.fn(), rpc: vi.fn(), profile: vi.fn() },
  cookieClient: { getUser: vi.fn(), signOut: vi.fn() },
  getAccount: vi.fn(),
  requireRole: vi.fn(),
  afterCallbacks: [] as Array<() => Promise<void> | void>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  env: { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "key" },
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
vi.mock("next/server", () => ({ after: (callback: () => void) => mocks.afterCallbacks.push(callback) }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: (_url: string, _key: string, options: { global?: { headers?: Record<string, string> } }) => ({
    rpc: (...args: unknown[]) => ({
      maybeSingle: () => mocks.stateless.rpc(options.global?.headers?.Authorization, ...args),
    }),
  }),
}));
vi.mock("@/lib/supabase/auth", () => ({
  createAuthClient: async () => mocks.authClient,
  createOneOffAuthClient: async () => ({
    ...mocks.stateless,
    resetPasswordForEmail: mocks.authClient.resetPasswordForEmail,
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { updateUserById: mocks.admin.updateUserById, signOut: mocks.admin.signOut } },
    rpc: mocks.admin.rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.admin.profile }) }) }),
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: mocks.cookieClient }) }));
vi.mock("@/lib/auth/session", () => ({
  homePath: { admin: "/admin/users", teacher: "/teacher/homework", student: "/student" },
  getAccount: mocks.getAccount,
  requireRole: mocks.requireRole,
}));

import {
  changeProfilePassword,
  changeTemporaryPassword,
  choosePasswordFromLink,
  requestReset,
  signIn,
} from "./actions";

const formOf = (values: Record<string, string>) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return form;
};

async function redirectOf(run: Promise<unknown>) {
  try {
    await run;
  } catch (error) {
    if (error instanceof Redirect) return error.url;
    throw error;
  }
  return null;
}

const account = (over: Record<string, unknown> = {}) => ({
  id: "u1",
  first_name: "Riya",
  full_name: "Riya Nair",
  role: "student",
  status: "active",
  must_change_password: false,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.afterCallbacks.length = 0;
  mocks.authClient.signOut.mockResolvedValue({ error: null });
  mocks.cookieClient.signOut.mockResolvedValue({ error: null });
  mocks.admin.signOut.mockResolvedValue({ error: null });
  mocks.admin.rpc.mockResolvedValue({ error: null });
  mocks.admin.profile.mockResolvedValue({ data: { email_deliverable: true }, error: null });
  mocks.admin.updateUserById.mockResolvedValue({ error: null });
  mocks.authClient.signInWithPassword.mockResolvedValue({ error: null });
  mocks.cookieClient.getUser.mockResolvedValue({ data: { user: { id: "u1", email: "riya@example.com" } } });
});

describe("signIn", () => {
  const login = (extra: Record<string, string> = {}) =>
    formOf({ email: "Riya@Example.com", password: "a-long-password", ...extra });
  const signedIn = () =>
    mocks.authClient.signInWithPassword.mockResolvedValue({
      data: { session: { access_token: "new-token" } },
      error: null,
    });

  it("gives one message for a wrong password and an unknown email", async () => {
    mocks.authClient.signInWithPassword.mockResolvedValue({ data: {}, error: { code: "invalid_credentials", status: 400 } });
    const result = await signIn(null, login());
    expect(result).toEqual({ ok: false, message: t("auth.login.error_credentials") });
  });

  it("says so when there have been too many tries", async () => {
    mocks.authClient.signInWithPassword.mockResolvedValue({ data: {}, error: { code: "over_request_rate_limit", status: 429 } });
    expect(await signIn(null, login())).toEqual({ ok: false, message: t("auth.login.error_too_many") });
  });

  it("gives the generic error for anything else, without the raw text", async () => {
    mocks.authClient.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "unexpected_failure", status: 500, message: "secret detail" },
    });
    const result = await signIn(null, login());
    expect(result).toEqual({ ok: false, message: t("common.error_generic") });
  });

  it("reads the account with the new access token, not the cookie store", async () => {
    signedIn();
    mocks.stateless.rpc.mockResolvedValue({ data: account(), error: null });
    await redirectOf(signIn(null, login()));
    expect(mocks.stateless.rpc).toHaveBeenCalledWith("Bearer new-token", "my_account");
  });

  it("signs out again and shows the credentials message when there is no profile", async () => {
    signedIn();
    mocks.stateless.rpc.mockResolvedValue({ data: null, error: null });
    const result = await signIn(null, login());
    expect(result).toEqual({ ok: false, message: t("auth.login.error_credentials") });
    expect(mocks.authClient.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it.each(["suspended", "deactivated"])("sends a %s person to the paused page", async (status) => {
    signedIn();
    mocks.stateless.rpc.mockResolvedValue({ data: account({ status }), error: null });
    expect(await redirectOf(signIn(null, login()))).toBe("/account-paused");
  });

  it("sends a person with a temporary password to set a new one", async () => {
    signedIn();
    mocks.stateless.rpc.mockResolvedValue({ data: account({ must_change_password: true }), error: null });
    expect(await redirectOf(signIn(null, login()))).toBe("/set-password");
  });

  it("opens next when it is a path on this site, otherwise the home page", async () => {
    signedIn();
    mocks.stateless.rpc.mockResolvedValue({ data: account(), error: null });
    expect(await redirectOf(signIn(null, login({ next: "/student/homework?x=1" })))).toBe("/student/homework?x=1");
    expect(await redirectOf(signIn(null, login({ next: "//evil.example.com" })))).toBe("/student");
    expect(await redirectOf(signIn(null, login({ next: "/a\\b" })))).toBe("/student");
    expect(await redirectOf(signIn(null, login()))).toBe("/student");
  });

  it("sends a teacher to the teacher home page", async () => {
    signedIn();
    mocks.stateless.rpc.mockResolvedValue({ data: account({ role: "teacher" }), error: null });
    expect(await redirectOf(signIn(null, login()))).toBe("/teacher/homework");
  });
});

describe("requestReset", () => {
  it("shows the same answer and does not call Auth before answering", async () => {
    const result = await requestReset(null, formOf({ email: "someone@example.com" }));
    expect(result).toEqual({ ok: true, data: undefined });
    expect(mocks.authClient.resetPasswordForEmail).not.toHaveBeenCalled();
    expect(mocks.afterCallbacks).toHaveLength(1);
  });

  it("gives the same answer when Auth fails or throws", async () => {
    const answers = [];
    for (const behaviour of [
      () => Promise.resolve({ data: {}, error: null }),
      () => Promise.resolve({ data: null, error: { code: "user_not_found", status: 400 } }),
      () => Promise.resolve({ data: null, error: { code: "over_email_send_rate_limit", status: 429 } }),
      () => Promise.reject(new Error("network down")),
    ]) {
      mocks.authClient.resetPasswordForEmail.mockImplementation(behaviour);
      mocks.afterCallbacks.length = 0;
      answers.push(await requestReset(null, formOf({ email: "someone@example.com" })));
      // The deferred call must never throw or change the answer.
      await expect(Promise.all(mocks.afterCallbacks.map((run) => run()))).resolves.toBeDefined();
    }
    expect(new Set(answers.map((answer) => JSON.stringify(answer))).size).toBe(1);
  });

  it("refuses an email that is not well formed, without calling Auth", async () => {
    const result = await requestReset(null, formOf({ email: "not-an-email" }));
    expect(result?.ok).toBe(false);
    expect(mocks.afterCallbacks).toHaveLength(0);
  });
});

describe("choosePasswordFromLink", () => {
  const link = (extra: Record<string, string> = {}) =>
    formOf({ tokenHash: "hash123", type: "recovery", password: "a-long-password", repeat: "a-long-password", ...extra });

  it("does not use the token when the passwords differ or are too short", async () => {
    const mismatch = await choosePasswordFromLink(null, link({ repeat: "another-long-one" }));
    expect(mismatch?.ok).toBe(false);
    const short = await choosePasswordFromLink(null, link({ password: "short", repeat: "short" }));
    expect(short?.ok).toBe(false);
    expect(mocks.stateless.verifyOtp).not.toHaveBeenCalled();
    expect(mocks.admin.updateUserById).not.toHaveBeenCalled();
  });

  it("sets the password of the person named by verifyOtp, then sends them to sign in", async () => {
    mocks.stateless.verifyOtp.mockResolvedValue({
      data: { user: { id: "linked-user" }, session: { access_token: "tmp" } },
      error: null,
    });
    expect(await redirectOf(choosePasswordFromLink(null, link()))).toBe("/login?password-saved=1");
    expect(mocks.stateless.verifyOtp).toHaveBeenCalledWith({ token_hash: "hash123", type: "recovery" });
    expect(mocks.admin.updateUserById).toHaveBeenCalledWith("linked-user", { password: "a-long-password", email_confirm: true });
    expect(mocks.admin.rpc).toHaveBeenNthCalledWith(1, "approve_password_change", { p_user_id: "linked-user" });
    expect(mocks.admin.rpc).toHaveBeenCalledWith("clear_must_change_password", { p_user_id: "linked-user" });
    // A visitor signed in as someone else in this browser ends up signed out.
    expect(mocks.cookieClient.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.cookieClient.getUser).not.toHaveBeenCalled();
  });

  it("refuses a link sent to an address that can't receive the school's mail", async () => {
    mocks.stateless.verifyOtp.mockResolvedValue({
      data: { user: { id: "linked-user" }, session: { access_token: "tmp" } },
      error: null,
    });
    mocks.admin.profile.mockResolvedValue({ data: { email_deliverable: false }, error: null });
    const result = await choosePasswordFromLink(null, link());
    expect(result).toMatchObject({ ok: false, fields: { link: "expired" } });
    expect(mocks.admin.rpc).not.toHaveBeenCalled();
    expect(mocks.admin.updateUserById).not.toHaveBeenCalled();
  });

  it("shows the expired screen for a used or expired link", async () => {
    mocks.stateless.verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: { code: "otp_expired", status: 403 } });
    const result = await choosePasswordFromLink(null, link());
    expect(result).toMatchObject({ ok: false, fields: { link: "expired" } });
    expect(mocks.admin.updateUserById).not.toHaveBeenCalled();
  });
});

describe("changeTemporaryPassword", () => {
  const change = (extra: Record<string, string> = {}) =>
    formOf({ current: "temp-password-1", password: "brand-new-password", repeat: "brand-new-password", ...extra });

  it("sends signed-out visitors to sign in and active people home", async () => {
    mocks.getAccount.mockResolvedValue(null);
    expect(await redirectOf(changeTemporaryPassword(null, change()))).toBe("/login");
    mocks.getAccount.mockResolvedValue(account());
    expect(await redirectOf(changeTemporaryPassword(null, change()))).toBe("/student");
  });

  it("does not let a suspended person through", async () => {
    mocks.getAccount.mockResolvedValue(account({ status: "suspended", must_change_password: true }));
    expect(await redirectOf(changeTemporaryPassword(null, change()))).toBe("/account-paused");
    expect(mocks.admin.updateUserById).not.toHaveBeenCalled();
  });

  it("refuses a wrong temporary password and changes nothing", async () => {
    mocks.getAccount.mockResolvedValue(account({ must_change_password: true }));
    mocks.stateless.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials", status: 400 } });
    const result = await changeTemporaryPassword(null, change());
    expect(result).toMatchObject({ ok: false, fields: { current: expect.any(String) } });
    expect(mocks.admin.updateUserById).not.toHaveBeenCalled();
  });

  it("sets the password, clears the flag, signs in again and goes home, in that order", async () => {
    mocks.getAccount.mockResolvedValue(account({ must_change_password: true }));
    mocks.stateless.signInWithPassword.mockResolvedValue({ error: null });
    const order: string[] = [];
    mocks.admin.updateUserById.mockImplementation(async () => (order.push("set"), { error: null }));
    mocks.admin.rpc.mockImplementation(async (name: string) => (order.push(name), { error: null }));
    mocks.authClient.signInWithPassword.mockImplementation(async () => (order.push("signin"), { error: null }));
    expect(await redirectOf(changeTemporaryPassword(null, change()))).toBe("/");
    expect(order).toEqual(["approve_password_change", "set", "clear_must_change_password", "signin"]);
    expect(mocks.stateless.signInWithPassword).toHaveBeenCalledWith({
      email: "riya@example.com",
      password: "temp-password-1",
    });
  });

  it("fails without signing in again when the flag cannot be cleared", async () => {
    mocks.getAccount.mockResolvedValue(account({ must_change_password: true }));
    mocks.stateless.signInWithPassword.mockResolvedValue({ error: null });
    mocks.admin.rpc.mockImplementation(async (name: string) => ({
      error: name === "clear_must_change_password" ? { code: "XX000", message: "boom" } : null,
    }));
    const result = await changeTemporaryPassword(null, change());
    expect(result).toEqual({ ok: false, message: t("common.error_generic") });
    expect(mocks.authClient.signInWithPassword).not.toHaveBeenCalled();
  });

  it("refuses a new password equal to the temporary one before asking Auth", async () => {
    mocks.getAccount.mockResolvedValue(account({ must_change_password: true }));
    const result = await changeTemporaryPassword(
      null,
      change({ password: "temp-password-1", repeat: "temp-password-1" }),
    );
    expect(result).toMatchObject({ ok: false, fields: { password: t("auth.force_change.error_same") } });
    expect(mocks.stateless.signInWithPassword).not.toHaveBeenCalled();
  });
});

describe("changeProfilePassword", () => {
  it("changes the password without touching the temporary-password flag", async () => {
    mocks.requireRole.mockResolvedValue(account());
    mocks.stateless.signInWithPassword.mockResolvedValue({ error: null });
    const result = await changeProfilePassword(
      null,
      formOf({ current: "old-password-1", password: "brand-new-password", repeat: "brand-new-password" }),
    );
    expect(result).toEqual({ ok: true, data: undefined });
    expect(mocks.admin.updateUserById).toHaveBeenCalledWith("u1", { password: "brand-new-password", email_confirm: true });
    expect(mocks.admin.rpc.mock.calls).toEqual([["approve_password_change", { p_user_id: "u1" }]]);
  });

  it("signs the person in again with the old password when the new one is refused", async () => {
    mocks.requireRole.mockResolvedValue(account());
    mocks.stateless.signInWithPassword.mockResolvedValue({ error: null });
    mocks.authClient.signInWithPassword.mockResolvedValue({ error: null });
    mocks.admin.updateUserById.mockResolvedValue({ error: { code: "weak_password", status: 422 } });
    const result = await changeProfilePassword(
      null,
      formOf({ current: "old-password-1", password: "brand-new-password", repeat: "brand-new-password" }),
    );
    expect(result).toMatchObject({ ok: false, fields: { password: expect.any(String) } });
    expect(mocks.authClient.signInWithPassword).toHaveBeenCalledWith({
      email: "riya@example.com",
      password: "old-password-1",
    });
  });
});
