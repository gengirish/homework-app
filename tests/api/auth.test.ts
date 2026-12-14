import { afterAll, describe, expect, test } from "vitest";

import { anonymous, authCall, password, people, publishableKey, server, setPassword, signIn, url } from "./helpers";

const contactEmail = async (id: string) =>
  (await server.from("student_contacts").select("email").eq("student_id", id).single()).data?.email;
const approve = (id: string, email: string, actor: string = people.admin.id) =>
  server.rpc("approve_email_change", { p_actor: actor, p_user_id: id, p_new_email: email });

describe("accounts exist only when the school makes them", () => {
  test("M-config-01/02 sign-up and anonymous sign-in are off", async () => {
    expect((await authCall("POST", "signup", { email: "new@example.com", password })).status).toBe(422);
    expect((await authCall("POST", "signup", {})).status).toBe(422);
  });

  test("R1.5 a login with no profile reaches nothing", async () => {
    const email = `no-profile-${Date.now()}@example.com`;
    const made = await server.auth.admin.createUser({ email, password, email_confirm: true });
    expect(made.error).toBeNull();
    const { client } = await signIn({ email });
    expect((await client.from("profiles").select("id")).data).toEqual([]);
    expect((await client.rpc("my_account")).data).toEqual([]);
    expect((await client.rpc("get_upload_limits")).error?.message).toBe("not_found");
    await server.auth.admin.deleteUser(made.data.user!.id);
  });

  test("M-refusal-01 a signed-out request is refused, and GraphQL isn't exposed", async () => {
    expect((await anonymous().from("profiles").select("id")).error?.code).toBe("42501");
    expect((await anonymous().rpc("my_account")).error?.code).toBe("42501");
    const graphql = await fetch(`${url}/graphql/v1`, {
      method: "POST",
      headers: { apikey: publishableKey, "content-type": "application/json" },
      body: JSON.stringify({ query: "{__schema{types{name}}}" }),
    });
    expect(graphql.ok).toBe(false);
  });

  test("M-leak-29 a role in user_metadata changes nothing", async () => {
    const { token } = await signIn(people.kabir);
    expect((await authCall("PUT", "user", { data: { role: "admin" } }, token)).status).toBe(200);
    const { client } = await signIn(people.kabir);
    const contacts = await client.from("student_contacts").select("student_id");
    // Not even their own row: contact details are for admins only (M-student_contacts-07).
    expect(contacts).toMatchObject({ error: null, data: [] });
    expect(await client.from("audit_log").select("id")).toMatchObject({ error: null, data: [] });
  });
});

describe("login emails and phones", () => {
  const changed = "parent+riya-new@example.com";

  afterAll(async () => {
    await approve(people.riya.id, people.riya.email);
    await server.auth.admin.updateUserById(people.riya.id, { email: people.riya.email, email_confirm: true });
  });

  test("M-email-01/08 a user can't change their own email or add a phone", async () => {
    const { token } = await signIn(people.riya);
    for (const body of [{ email: "free@example.com" }, { phone: "+919999999999" }]) {
      const refused = await authCall("PUT", "user", body, token);
      expect(refused.status).toBeGreaterThanOrEqual(400);
      expect(refused.text).toContain("email_change_refused");
      expect(refused.text).not.toContain("example.com");
    }
    const { data } = await server.auth.admin.getUserById(people.riya.id);
    expect(data.user?.email).toBe(people.riya.email);
    expect(data.user?.new_email ?? "").toBe("");
    expect(data.user?.phone ?? "").toBe("");
    expect(await contactEmail(people.riya.id)).toBe(people.riya.email);
  });

  test("M-email-02/03 the server is refused without an approval for this person and address", async () => {
    const update = () =>
      server.auth.admin.updateUserById(people.riya.id, { email: changed, email_confirm: true });
    expect((await update()).error).not.toBeNull();
    await approve(people.kabir.id, changed);
    expect((await update()).error).not.toBeNull();
    await approve(people.riya.id, "other@example.com");
    expect((await update()).error).not.toBeNull();
  });

  test("M-email-04/05 an approval works once, and the contact record follows", async () => {
    expect((await approve(people.riya.id, changed)).error).toBeNull();
    const first = await server.auth.admin.updateUserById(people.riya.id, {
      email: changed,
      email_confirm: true,
    });
    expect(first.error).toBeNull();
    expect(await contactEmail(people.riya.id)).toBe(changed);
    const second = await server.auth.admin.updateUserById(people.riya.id, {
      email: people.riya.email,
      email_confirm: true,
    });
    expect(second.error).not.toBeNull();
  });

  /** A student whose link went to the wrong address, and the admin's correction of that address. */
  async function wrongAddress(type: "invite" | "recovery") {
    const tag = crypto.randomUUID().slice(0, 8);
    const [old, right] = [`parent+old-${tag}@example.com`, `parent+right-${tag}@example.com`];
    if (type === "recovery") {
      expect((await server.auth.admin.createUser({ email: old, password, email_confirm: true })).error).toBeNull();
    }
    const link = await server.auth.admin.generateLink({ type, email: old });
    expect(link.error).toBeNull();
    const userId = link.data.user!.id;
    const made = await server.rpc("create_user_records", {
      p_actor: people.admin.id,
      p_user_id: userId,
      p_role: "student",
      p_full_name: `Meera ${tag}`,
      p_first_name: "Meera",
    });
    expect(made.error).toBeNull();
    const client = anonymous();
    return {
      client,
      old,
      userId,
      open: async () =>
        (await client.auth.verifyOtp({ type, token_hash: link.data.properties!.hashed_token })).data.session,
      correct: async () => {
        expect((await approve(userId, right)).error).toBeNull();
        const changed = await server.auth.admin.updateUserById(userId, { email: right, email_confirm: true });
        expect(changed.error).toBeNull();
      },
    };
  }

  test.each(["invite", "recovery"] as const)("M-email-09 an %s link to the old address stops working", async (type) => {
    const unchanged = await wrongAddress(type);
    expect(await unchanged.open()).not.toBeNull();
    const corrected = await wrongAddress(type);
    await corrected.correct();
    expect(await corrected.open()).toBeNull();
  });

  test("M-email-10 whoever was already signed in is signed out when the email changes", async () => {
    const stranger = await wrongAddress("invite");
    expect(await stranger.open()).not.toBeNull();
    expect((await stranger.client.auth.getUser()).error).toBeNull();
    await setPassword(stranger.userId, "a-strangers-password");
    const { client } = await signIn({ email: stranger.old }, "a-strangers-password");
    const seen = async () => (await client.from("profiles").select("id")).data?.length;
    expect(await seen()).toBe(1);
    await stranger.correct();
    expect(await seen()).toBe(0);
    expect((await client.auth.refreshSession()).error).not.toBeNull();
    expect((await stranger.client.auth.refreshSession()).error).not.toBeNull();
  });

  test("M-email-07 only an admin can approve, and only through the server", async () => {
    const refused = await approve(people.riya.id, "x@example.com", people.anil.id);
    expect(refused.error).not.toBeNull();
    const { client } = await signIn(people.admin);
    const direct = await client.rpc("approve_email_change", {
      p_actor: people.admin.id,
      p_user_id: people.riya.id,
      p_new_email: "x@example.com",
    });
    expect(direct.error?.code).toBe("42501");
  });
});

describe("access ends at once", () => {
  test("M-suspended-12 an old token is useless after signing out", async () => {
    const { client, token } = await signIn(people.anil);
    expect((await client.from("profiles").select("id")).data?.length).toBeGreaterThan(1);
    expect((await authCall("POST", "logout", {}, token)).status).toBe(204);
    const old = (path: string, init?: RequestInit) =>
      fetch(`${url}/rest/v1/${path}`, {
        ...init,
        headers: {
          apikey: publishableKey,
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
      }).then((response) => response.json());
    expect(await old("profiles?select=id")).toEqual([]);
    expect((await old("rpc/get_upload_limits", { method: "POST", body: "{}" })).message).toBe("not_found");
  });

  test("R2.8 suspending blocks the very next request with the same token, and can be undone", async () => {
    const admin = await signIn(people.admin);
    const kabir = await signIn(people.kabir);
    const names = async () => (await kabir.client.from("profiles").select("id")).data?.length;
    const before = await names();
    expect(before).toBeGreaterThan(1);
    const set = (status: string) =>
      admin.client.rpc("set_user_status", { p_user_id: people.kabir.id, p_status: status });
    expect((await set("suspended")).error).toBeNull();
    expect(await names()).toBe(0);
    expect((await set("active")).error).toBeNull();
    // M-suspended-14: the pause may have been for a lost phone, so the old session stays dead.
    expect(await names()).toBe(0);
    expect((await kabir.client.auth.refreshSession()).error).not.toBeNull();
    const again = await signIn(people.kabir);
    expect((await again.client.from("profiles").select("id")).data?.length).toBe(before);
  });

  test("M-temp-password-01/05 a temporary password gives nothing, even after a direct change", async () => {
    const { client, token } = await signIn(people.tara);
    expect((await client.from("profiles").select("id")).data).toEqual([]);
    expect((await client.rpc("my_account")).data).toMatchObject([{ must_change_password: true }]);
    const refused = await authCall("PUT", "user", { password: "another-local-1" }, token);
    expect(refused.status).toBeGreaterThanOrEqual(400);
    expect(refused.text).toContain("password_change_refused");
    expect((await client.from("profiles").select("id")).data).toEqual([]);
  });

  test("M-suspended-15 nobody can set a password behind the app's back, paused or not", async () => {
    const admin = await signIn(people.admin);
    const thief = await signIn(people.dev);
    const steal = () => authCall("PUT", "user", { password: "stolen-local-1" }, thief.token);
    expect((await steal()).text).toContain("password_change_refused");
    const set = (status: string) => admin.client.rpc("set_user_status", { p_user_id: people.dev.id, p_status: status });
    expect((await set("suspended")).error).toBeNull();
    expect((await steal()).text).toContain("password_change_refused");
    expect((await set("active")).error).toBeNull();
    await expect(signIn(people.dev, "stolen-local-1")).rejects.toThrow();
    await expect(signIn(people.dev)).resolves.toBeDefined();
  });

  test("M-suspended-16 a sign-in with an emailed link gives nothing", async () => {
    const link = await server.auth.admin.generateLink({ type: "magiclink", email: people.om.email });
    const client = anonymous();
    const used = await client.auth.verifyOtp({ type: "magiclink", token_hash: link.data.properties!.hashed_token });
    expect(used.data.session).not.toBeNull();
    const seen = await client.from("profiles").select("id");
    expect(seen.error).toBeNull();
    expect(seen.data).toEqual([]);
    expect((await client.rpc("get_upload_limits")).error?.message).toBe("not_found");
  });
});

describe("passwords and invites", () => {
  test("R2.17 a password set by the server ends every session", async () => {
    const { client } = await signIn(people.isha);
    expect((await client.from("profiles").select("id")).data?.length).toBeGreaterThan(0);
    await setPassword(people.isha.id, "another-local-2");
    expect((await client.from("profiles").select("id")).data).toEqual([]);
    await setPassword(people.isha.id, password);
  });

  test("R2.4 a resent invite cancels the earlier link", async () => {
    const email = `invited-${Date.now()}@example.com`;
    const first = await server.auth.admin.generateLink({ type: "invite", email });
    expect((await server.auth.admin.inviteUserByEmail(email)).error).toBeNull();
    const opened = await authCall("POST", "verify", {
      type: "invite",
      token_hash: first.data.properties!.hashed_token,
    });
    expect(opened.status).toBe(403);
    await server.auth.admin.deleteUser(first.data.user!.id);
  });
});

describe("contact details", () => {
  test("M-leak-01/02/03 joins and filters give a teacher nothing", async () => {
    const { client } = await signIn(people.anil);
    const direct = await client.from("student_contacts").select("*");
    expect(direct.error).toBeNull();
    expect(direct.data).toEqual([]);
    const joined = await client
      .from("profiles")
      .select("id, student_contacts!student_contacts_student_id_fkey(*)");
    for (const row of (joined.data ?? []) as { student_contacts: unknown }[]) {
      expect([null, undefined, []]).toContainEqual(row.student_contacts);
    }
    const guess = (pattern: string) =>
      client
        .from("profiles")
        .select("id, student_contacts!student_contacts_student_id_fkey!inner(student_id)")
        .like("student_contacts.guardian_phone", pattern);
    expect((await guess("+91%")).data).toEqual((await guess("+99%")).data);
  });

  test("M-leak-16/18 no role can list, sign, read or add files directly", async () => {
    const path = "review/real-file.pdf";
    const pdf = () => new Blob(["%PDF-1.4"], { type: "application/pdf" });
    for (const bucket of ["homework-pdfs", "submission-files", "chat-attachments"]) {
      // A real file, so that a refusal can't be "there is no such file".
      const put = await server.storage.from(bucket).upload(path, pdf(), { upsert: true });
      expect(put.error).toBeNull();
      expect((await server.storage.from(bucket).createSignedUrl(path, 60)).error).toBeNull();
      for (const person of [people.admin, people.anil, people.riya]) {
        const files = (await signIn(person)).client.storage.from(bucket);
        expect((await files.list("review")).data ?? []).toEqual([]);
        expect((await files.createSignedUrl(path, 60)).error).not.toBeNull();
        expect((await files.download(path)).error).not.toBeNull();
        expect((await files.upload("review/new.pdf", pdf())).error).not.toBeNull();
      }
      await server.storage.from(bucket).remove([path]);
    }
  });
});
