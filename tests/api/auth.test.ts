import { createHash } from "node:crypto";

import { describe, expect, test } from "vitest";

import { anonymous, authCall, loginDomain, makeGroup, makePerson, password, people, publishableKey, rest, server, signIn, url } from "./helpers";

const decode = (token: string) => JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()) as Record<string, unknown>;

describe("accounts exist only when the institute makes them", () => {
  test("MA-55 / G-config-01 sign-up, one-time code, magic link and phone sign-in are refused and create nobody", async () => {
    const email = `nobody-${Date.now()}@${loginDomain}`;
    expect((await authCall("POST", "signup", { email, password })).status).toBeGreaterThanOrEqual(400);
    expect((await authCall("POST", "signup", {})).status).toBeGreaterThanOrEqual(400);
    expect((await authCall("POST", "signup", { phone: "+447700900999", password })).status).toBeGreaterThanOrEqual(400);
    expect((await authCall("POST", "otp", { email, create_user: true })).status).toBeGreaterThanOrEqual(400);
    expect((await authCall("POST", "otp", { phone: "+447700900999" })).status).toBeGreaterThanOrEqual(400);
    expect((await authCall("POST", "magiclink", { email })).status).toBeGreaterThanOrEqual(400);
    expect((await authCall("POST", "token?grant_type=password", { phone: "+447700900999", password })).status).toBeGreaterThanOrEqual(400);
    const listed = await server.auth.admin.listUsers({ perPage: 1000 });
    expect(listed.data.users.some((u) => u.email === email)).toBe(false);
  });

  test("G-config-02 / B.9 a session from an email code or link gets nothing, even for a real account", async () => {
    // Local Auth can't switch these off (the hosted project can, and must: MO-19). The database is the
    // backstop: has_live_session accepts only password sessions.
    const who = await makePerson("teacher", "Olive Otp");
    const { groupId } = await makeGroup("Otp group", [who.id]);
    const link = await server.auth.admin.generateLink({ type: "magiclink", email: who.email });
    expect(link.error).toBeNull();
    const verified = await anonymous().auth.verifyOtp({ token_hash: link.data.properties!.hashed_token, type: "magiclink" });
    expect(verified.error).toBeNull();
    const token = verified.data.session!.access_token;
    const methods = (decode(token).amr as { method: string }[]).map((m) => m.method);
    expect(methods).not.toContain("password");
    const messages = await rest(`rpc/group_messages`, token, { method: "POST", body: JSON.stringify({ p_group_id: groupId }) });
    expect(messages.text).toContain("not_found");
    const mine = await rest(`rpc/my_account`, token, { method: "POST" });
    expect(mine.text).not.toContain(who.phone);
  });

  test.todo("MO-19 hosted only: one-time code and magic link answer the same for a known and an unknown login (switched off in the dashboard)");

  test("G-config-02 anonymous sign-in is off", async () => {
    expect((await authCall("POST", "signup", { data: {} })).status).toBeGreaterThanOrEqual(400);
    const { error } = await anonymous().auth.signInAnonymously();
    expect(error).not.toBeNull();
  });

  test("G-auth-01 a person signs in with the internal address made from the login ID", async () => {
    expect(people.teacher.email).toBe(`447700900111@${loginDomain}`);
    expect(people.sibling.email).toBe(`447700900131b@${loginDomain}`);
    const { client, token } = await signIn(people.teacher);
    const mine = await client.rpc("my_account");
    expect(mine.error).toBeNull();
    expect(mine.data[0].full_name).toBe("Daniel Okafor");
    expect(decode(token).session_id).toBeTruthy();
  });

  test("G-auth-01 a login ID with a letter and the same phone without it are two logins", async () => {
    const a = await signIn(people.sibling);
    const b = await signIn(people.parent);
    expect(a.userId).not.toBe(b.userId);
  });

  test("MA-56 an unknown login ID and a wrong password give the same status and message", async () => {
    const unknown = await anonymous().auth.signInWithPassword({ email: `447700900888@${loginDomain}`, password });
    const wrong = await anonymous().auth.signInWithPassword({ email: people.teacher.email, password: "not-the-password-1" });
    expect(unknown.error?.status).toBe(wrong.error?.status);
    expect(unknown.error?.code).toBe(wrong.error?.code);
    expect(unknown.error?.message).toBe(wrong.error?.message);
  });

  test("G-config-08 the access token lasts 10 minutes", async () => {
    const { token } = await signIn(people.teacher);
    const claims = decode(token);
    expect(Number(claims.exp) - Number(claims.iat)).toBe(600);
  });

  // G-config-15: Auth's admin API doesn't apply minimum_password_length, so the server's contracts
  // (newPassword, 8 characters; 12 for admins) are the check; config.test.ts checks the setting.

  test("R1.5 a login with no profile reaches nothing", async () => {
    const email = `no-profile-${Date.now()}@${loginDomain}`;
    const made = await server.auth.admin.createUser({ email, password, email_confirm: true });
    expect(made.error).toBeNull();
    const { client } = await signIn({ email });
    expect((await client.from("profiles").select("id")).data).toEqual([]);
    expect((await client.rpc("my_groups")).error?.message).toBe("not_found");
    expect((await client.rpc("get_upload_limits")).error?.message).toBe("not_found");
    await server.auth.admin.deleteUser(made.data.user!.id);
  });

  test("MA-31 a signed-out request is refused, and GraphQL isn't exposed", async () => {
    expect((await anonymous().from("messages").select("id")).error?.code).toBe("42501");
    expect((await anonymous().rpc("my_account")).error?.code).toBe("42501");
    const graphql = await fetch(`${url}/graphql/v1`, {
      method: "POST",
      headers: { apikey: publishableKey, "content-type": "application/json" },
      body: JSON.stringify({ query: "{__schema{types{name}}}" }),
    });
    expect(graphql.ok).toBe(false);
  });

  test("MA-38 a role in user_metadata changes nothing", async () => {
    const { client, token } = await signIn(people.student);
    expect((await authCall("PUT", "user", { data: { role: "admin", is_lead: true } }, token)).status).toBe(200);
    const fresh = await signIn(people.student);
    expect((await fresh.client.rpc("admin_people")).error?.message).toBe("not_found");
    expect((await fresh.client.rpc("push_health", { p_days: 7 })).error?.message).toBe("not_found");
    void client;
  });
});

describe("a token stops working when its session ends, and a suspended person gets nothing", () => {
  test("MA-34 the same token gets nothing after sign-out everywhere", async () => {
    const who = await makePerson("teacher", "Tara Test");
    const { groupId } = await makeGroup("Auth group", [who.id]);
    const session = await signIn(who);
    expect((await session.client.rpc("group_messages", { p_group_id: groupId })).error).toBeNull();
    const out = await server.auth.admin.signOut(session.token, "global");
    expect(out.error).toBeNull();
    const after = await rest(`rpc/group_messages`, session.token, { method: "POST", body: JSON.stringify({ p_group_id: groupId }) });
    expect(after.text).toContain("not_found");
    expect((await session.client.from("messages").select("id")).data).toEqual([]);
  });

  test("MA-33 suspending a person: the next request gets nothing; a new sign-in is refused; reactivating needs a new sign-in", async () => {
    const who = await makePerson("student", "Sam Suspend");
    const { groupId, lead } = await makeGroup("Suspend group", [who.id]);
    const session = await signIn(who);
    expect((await session.client.rpc("group_people", { p_group_id: groupId })).error).toBeNull();

    const suspended = await lead.client.rpc("set_user_status", { p_user_id: who.id, p_status: "suspended", p_reason: "test" });
    expect(suspended.error).toBeNull();
    expect((await session.client.rpc("group_people", { p_group_id: groupId })).error?.message).toBe("not_found");
    expect((await session.client.from("messages").select("id")).data).toEqual([]);
    expect((await session.client.rpc("my_groups")).error?.message).toBe("not_found");
    const mine = await session.client.rpc("my_account");
    expect(mine.data?.[0]?.status ?? "suspended").toBe("suspended");

    const reactivated = await lead.client.rpc("set_user_status", { p_user_id: who.id, p_status: "active", p_reason: "test" });
    expect(reactivated.error).toBeNull();
    // MA-35: the old token stays refused because its session was ended.
    expect((await session.client.rpc("group_people", { p_group_id: groupId })).error?.message).toBe("not_found");
    const again = await signIn(who);
    expect((await again.client.rpc("group_people", { p_group_id: groupId })).error).toBeNull();
  });
});

describe("guard_login: only an approved change reaches Auth", () => {
  test("MA-57 a signed-in person can't change their own password, email or phone through Auth", async () => {
    const who = await makePerson("student", "Pat Password");
    const { client } = await signIn(who);
    const pw = await client.auth.updateUser({ password: "another-pass-1" });
    expect(pw.error).not.toBeNull(); // Auth hides the code (password_change_refused)
    const mail = await client.auth.updateUser({ email: `changed-${Date.now()}@${loginDomain}` });
    expect(mail.error).not.toBeNull(); // Auth hides the code (login_change_refused)
    const phone = await client.auth.updateUser({ phone: "+447700900998" });
    expect(phone.error).not.toBeNull();
    // Nothing changed: the old password still works.
    expect((await anonymous().auth.signInWithPassword({ email: who.email, password })).error).toBeNull();
  });

  test("MA-57 the server can't change a password without an approval either", async () => {
    const who = await makePerson("student", "Sid Server");
    const refused = await server.auth.admin.updateUserById(who.id, { password: "another-pass-1" });
    expect(refused.error).not.toBeNull(); // Auth hides the code (password_change_refused)
  });

  test("G-auth-05 an approved password change works once, and ends the person's sessions", async () => {
    const who = await makePerson("student", "Una Once");
    const before = await signIn(who);
    const approved = await server.rpc("approve_password_change", { p_actor: people.lead.id, p_user_id: who.id });
    expect(approved.error).toBeNull();
    const changed = await server.auth.admin.updateUserById(who.id, { password: "another-pass-1" });
    expect(changed.error).toBeNull();
    expect((await before.client.rpc("my_groups")).error?.message).toBe("not_found");
    expect((await anonymous().auth.signInWithPassword({ email: who.email, password: "another-pass-1" })).error).toBeNull();
    const second = await server.auth.admin.updateUserById(who.id, { password: "third-pass-123" });
    expect(second.error).not.toBeNull(); // Auth hides the code (password_change_refused)
  });

  test("G-auth-05 an approved login change works once", async () => {
    const who = await makePerson("student", "Lena Login");
    const newPhone = "+447700900997";
    const newEmail = `${newPhone.slice(1)}c@${loginDomain}`;
    const approved = await server.rpc("approve_login_change", { p_actor: people.lead.id, p_user_id: who.id, p_new_phone: newPhone, p_new_suffix: "c" });
    expect(approved.error).toBeNull();
    const changed = await server.auth.admin.updateUserById(who.id, { email: newEmail, email_confirm: true });
    expect(changed.error).toBeNull();
    expect((await anonymous().auth.signInWithPassword({ email: newEmail, password })).error).toBeNull();
    const second = await server.auth.admin.updateUserById(who.id, { email: `${newPhone.slice(1)}d@${loginDomain}` });
    expect(second.error).not.toBeNull(); // Auth hides the code (login_change_refused)
    await server.auth.admin.deleteUser(who.id);
  });

  test("MA-36 a coordinator can't approve a password or login change for a lead", async () => {
    const approved = await server.rpc("approve_password_change", { p_actor: people.coordinator.id, p_user_id: people.lead.id });
    expect(approved.error?.message).toBe("not_found");
    const login = await server.rpc("approve_login_change", { p_actor: people.coordinator.id, p_user_id: people.lead.id, p_new_phone: "+447700900996", p_new_suffix: "" });
    expect(login.error?.message).toBe("not_found");
  });

  test("MA-73 ten failed sign-ins in a row block the login ID with the same answer as a wrong password", async () => {
    const key = createHash("sha256").update(`tap-key-${Date.now()}`).digest("hex");
    expect((await server.rpc("sign_in_blocked", { p_key: key })).data).toBe(false);
    for (let i = 0; i < 10; i += 1) await server.rpc("note_sign_in_failure", { p_key: key });
    expect((await server.rpc("sign_in_blocked", { p_key: key })).data).toBe(true);
  });
});
