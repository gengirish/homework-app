import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server-env", () => ({ loginEmailDomain: () => "login.example.com" }));
vi.mock("./failure-key", () => ({ failureKey: (id: string) => `key:${id}` }));

const rpc = vi.fn();
const updateUserById = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc, auth: { admin: { updateUserById } } }),
}));
const signInWithPassword = vi.fn();
const oneOffSignIn = vi.fn();
vi.mock("@/lib/supabase/auth", () => ({
  createAuthClient: async () => ({ signInWithPassword }),
  createOneOffAuthClient: async () => ({ signInWithPassword: oneOffSignIn }),
}));

import { changeOwnPassword, setPassword } from "./set-password";

const ids = { actorId: "admin-1", userId: "user-1" };

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: null, error: null });
  updateUserById.mockResolvedValue({ error: null });
  signInWithPassword.mockResolvedValue({ error: null });
  oneOffSignIn.mockResolvedValue({ error: null });
});

describe("setPassword", () => {
  it("approves the change before it changes the password", async () => {
    const result = await setPassword({ ...ids, role: "teacher", password: "long-enough" });
    expect(result).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("approve_password_change", { p_actor: "admin-1", p_user_id: "user-1" });
    expect(updateUserById).toHaveBeenCalledWith("user-1", { password: "long-enough" });
    expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(updateUserById.mock.invocationCallOrder[0]);
  });

  it("asks admins for 12 characters before approving anything", async () => {
    expect(await setPassword({ ...ids, role: "admin", password: "eleven-char" })).toEqual({
      ok: false,
      reason: "admin_short",
    });
    expect(rpc).not.toHaveBeenCalled();
    expect(updateUserById).not.toHaveBeenCalled();
    expect(await setPassword({ ...ids, role: "admin", password: "twelve-chars" })).toEqual({ ok: true });
  });

  it("changes nothing when the database refuses the approval", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "not_found" } });
    expect(await setPassword({ ...ids, role: "student", password: "long-enough" })).toEqual({
      ok: false,
      reason: "refused",
    });
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it("reads Auth's refusals by code", async () => {
    updateUserById.mockResolvedValue({ error: { code: "weak_password", status: 422 } });
    expect(await setPassword({ ...ids, role: "student", password: "long-enough" })).toEqual({
      ok: false,
      reason: "weak",
    });
    updateUserById.mockResolvedValue({ error: { code: "same_password", status: 422 } });
    expect(await setPassword({ ...ids, role: "student", password: "long-enough" })).toEqual({
      ok: false,
      reason: "same",
    });
  });

  it("withdraws the approval when Auth refuses the new password", async () => {
    updateUserById.mockResolvedValue({ error: { code: "weak_password", status: 422 } });
    await setPassword({ ...ids, role: "student", password: "long-enough" });
    expect(rpc).toHaveBeenLastCalledWith("withdraw_password_change", { p_user_id: "user-1" });
  });

  it("leaves no withdrawal behind a change that worked", async () => {
    await setPassword({ ...ids, role: "student", password: "long-enough" });
    expect(rpc).not.toHaveBeenCalledWith("withdraw_password_change", expect.anything());
  });
});

describe("changeOwnPassword", () => {
  const own = { id: "user-1", role: "student" as const, loginId: "+447700900121", current: "old-password", password: "new-password" };

  it("checks the current password first, with a client that keeps nothing", async () => {
    oneOffSignIn.mockResolvedValue({ error: { code: "invalid_credentials", status: 400 } });
    expect(await changeOwnPassword(own)).toEqual({ ok: false, reason: "current_wrong" });
    expect(oneOffSignIn).toHaveBeenCalledWith({
      email: "447700900121@login.example.com",
      password: "old-password",
    });
    expect(rpc).not.toHaveBeenCalledWith("approve_password_change", expect.anything());
  });

  it("counts a wrong current password towards the sign-in lockout", async () => {
    oneOffSignIn.mockResolvedValue({ error: { code: "invalid_credentials", status: 400 } });
    await changeOwnPassword(own);
    expect(rpc).toHaveBeenCalledWith("note_sign_in_failure", { p_key: "key:+447700900121" });
  });

  it("refuses to check the password at all while the login is locked", async () => {
    rpc.mockImplementation(async (name: string) => ({ data: name === "sign_in_blocked", error: null }));
    expect(await changeOwnPassword(own)).toEqual({ ok: false, reason: "rate_limited" });
    expect(oneOffSignIn).not.toHaveBeenCalled();
  });

  it("is its own actor, and signs this device in again", async () => {
    expect(await changeOwnPassword(own)).toEqual({ ok: true, signedIn: true });
    expect(rpc).toHaveBeenCalledWith("approve_password_change", { p_actor: "user-1", p_user_id: "user-1" });
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "447700900121@login.example.com",
      password: "new-password",
    });
  });

  it("signs in again with the old password when Auth refuses the new one", async () => {
    updateUserById.mockResolvedValue({ error: { code: "weak_password", status: 422 } });
    expect(await changeOwnPassword(own)).toEqual({ ok: false, reason: "weak" });
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "447700900121@login.example.com",
      password: "old-password",
    });
  });
});
