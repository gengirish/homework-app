/* eslint-disable @typescript-eslint/no-explicit-any -- the fakes only need to look like the clients */
import { beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";


vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
}));
vi.mock("@/lib/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

const { requireRole } = await import("@/lib/auth/session");
const { createClient } = await import("@/lib/supabase/server");
const { createAdminClient } = await import("@/lib/supabase/admin");
const actions = await import("./actions");

const ADMIN = "00000000-0000-4000-8000-000000000001";
const NEW_ID = "00000000-0000-4000-8000-000000000099";
const SECTION = "00000000-0000-4000-8000-000000000181";

type World = {
  /** Profiles that exist, by id. */
  profiles: Set<string>;
  /** Emails already in student_contacts. */
  contactEmails: Set<string>;
  inviteResult: any;
  createUserResult: any;
  recordsError: any;
  deleteError: any;
  updateUserError: any;
  requireError: any;
  moveError: any;
  statusError: any;
  flags: { user_id: string; must_change_password: boolean; email_deliverable: boolean }[];
  authUser: any;
  /** The profile shows up from this check on (1 = the first). */
  appearOnCheck: number | null;
  profileChecks: number;
};

let calls: string[];
let args: Record<string, any[]>;
let world: World;

const note = (name: string, value?: unknown) => {
  calls.push(name);
  (args[name] ??= []).push(value);
};

function install() {
  const reply = (data: any, error: any = null) => ({ data, error });
  const supabase = {
    from(table: string) {
      const filter: Record<string, string> = {};
      const builder: any = {
        select: () => builder,
        update: (values: unknown) => {
          note(`update:${table}`, values);
          return builder;
        },
        eq: (column: string, value: string) => {
          filter[column] = value;
          return builder;
        },
        limit: async () => {
          note(`check:${table}`, filter);
          return reply(world.contactEmails.has(filter.email) ? [{ student_id: "x" }] : []);
        },
        maybeSingle: async () => {
          note(`check:${table}`, filter);
          world.profileChecks += 1;
          const appeared = world.appearOnCheck !== null && world.profileChecks >= world.appearOnCheck;
          return reply(
            world.profiles.has(filter.id) || appeared ? { id: filter.id, role: "student", full_name: "Riya Nair", first_name: "Riya", status: "active" } : null,
          );
        },
        single: async () => reply({ id: filter.id }),
      };
      return builder;
    },
    rpc: async (name: string, params?: unknown) => {
      note(`rpc:${name}`, params);
      if (name === "admin_user_flags") return reply(world.flags);
      if (name === "move_student") return reply(null, world.moveError);
      if (name === "set_user_status") return reply(null, world.statusError);
      return reply(null);
    },
  };
  const admin = {
    rpc: async (name: string, params?: unknown) => {
      note(`admin.rpc:${name}`, params);
      if (name === "create_user_records") return reply(null, world.recordsError);
      if (name === "require_password_change") return reply(null, world.requireError);
      return reply(null);
    },
    auth: {
      admin: {
        inviteUserByEmail: async (email: string, options: unknown) => {
          note("auth.invite", { email, options });
          return world.inviteResult;
        },
        createUser: async (attributes: unknown) => {
          note("auth.createUser", attributes);
          return world.createUserResult;
        },
        deleteUser: async (id: string) => {
          note("auth.deleteUser", id);
          return reply(null, world.deleteError);
        },
        updateUserById: async (id: string, attributes: unknown) => {
          note("auth.updateUserById", { id, attributes });
          return reply({ user: { id } }, world.updateUserError);
        },
        getUserById: async () => reply({ user: world.authUser }),
      },
      resetPasswordForEmail: async () => {
        note("auth.reset");
        return reply({});
      },
    },
  };
  vi.mocked(createClient).mockResolvedValue(supabase as never);
  vi.mocked(createAdminClient).mockReturnValue(admin as never);
}

beforeEach(() => {
  calls = [];
  args = {};
  world = {
    profiles: new Set(),
    contactEmails: new Set(),
    inviteResult: { data: { user: { id: NEW_ID } }, error: null },
    createUserResult: { data: { user: { id: NEW_ID } }, error: null },
    recordsError: null,
    deleteError: null,
    updateUserError: null,
    requireError: null,
    moveError: null,
    statusError: null,
    flags: [{ user_id: NEW_ID, must_change_password: false, email_deliverable: true }],
    authUser: { email: "riya@example.com", email_confirmed_at: undefined, last_sign_in_at: undefined },
    appearOnCheck: null,
    profileChecks: 0,
  };
  vi.mocked(requireRole).mockReset();
  vi.mocked(requireRole).mockResolvedValue({ id: ADMIN, role: "admin", status: "active" } as never);
  vi.mocked(createClient).mockReset();
  vi.mocked(createAdminClient).mockReset();
  install();
});

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.append(key, value);
  return data;
};
const student = {
  fullName: "Riya Nair",
  firstName: "Riya",
  role: "student",
  email: "Parent+Riya@Example.com",
  firstPassword: "invite",
  sectionId: SECTION,
  rollNumber: "4",
  guardianPhone: "90000 00002",
};

// Creating a person -----------------------------------------------------------------------------

test("an invite goes in order: login, profile check, records, audit entry, class", async () => {
  const result = await actions.createUser(null, form(student));
  expect(result).toMatchObject({ ok: true, data: { mode: "invite", userId: NEW_ID, classMissing: false } });
  expect(calls.filter((call) => !call.startsWith("check:student_contacts"))).toEqual([
    "auth.invite",
    "check:profiles",
    "admin.rpc:create_user_records",
    "rpc:log_admin_event",
    "rpc:move_student",
  ]);
  // Only the first name goes into the login's metadata, and the email is in lower case.
  expect(args["auth.invite"][0]).toEqual({
    email: "parent+riya@example.com",
    options: { data: { first_name: "Riya" } },
  });
  expect(args["admin.rpc:create_user_records"][0]).toMatchObject({
    p_actor: ADMIN,
    p_user_id: NEW_ID,
    p_role: "student",
    p_email_deliverable: true,
    p_must_change_password: false,
    p_contacts: { guardian_phone: "+919000000002" },
  });
  expect(args["rpc:log_admin_event"][0]).toEqual({ p_action: "user.invite_sent", p_target_user: NEW_ID });
  expect(args["rpc:move_student"][0]).toMatchObject({ p_student_id: NEW_ID, p_to_section: SECTION, p_roll_number: 4 });
});

test("the actor comes from the session, not from the form", async () => {
  await actions.createUser(null, form({ ...student, actor: "someone-else", p_actor: "someone-else" }));
  expect(args["admin.rpc:create_user_records"][0].p_actor).toBe(ADMIN);
});

test("a temporary password is made on the server, shown once and never logged or sent on", async () => {
  const result = await actions.createUser(null, form({ ...student, firstPassword: "temporary", sectionId: "" }));
  expect(result?.ok).toBe(true);
  const password = (result as any).data.password as string;
  expect(password.length).toBeGreaterThanOrEqual(12);
  expect(args["auth.createUser"][0]).toMatchObject({
    email_confirm: true,
    password,
    user_metadata: { first_name: "Riya" },
  });
  expect(args["admin.rpc:create_user_records"][0]).toMatchObject({
    p_email_deliverable: false,
    p_must_change_password: true,
  });
  // No invite, no audit entry for one, no class asked for.
  expect(calls).not.toContain("auth.invite");
  expect(calls).not.toContain("rpc:log_admin_event");
  expect(calls).not.toContain("rpc:move_student");
  // The password is in the Auth call and the result, and nowhere else.
  const elsewhere = JSON.stringify({ ...args, "auth.createUser": undefined });
  expect(elsewhere).not.toContain(password);
  expect((result as any).data.message).not.toContain(password);
});

test("if the profile can't be made, the new login is deleted and the admin is told it was not made", async () => {
  world.recordsError = { code: "23505", message: "boom" };
  const result = await actions.createUser(null, form(student));
  expect(result).toEqual({ ok: false, message: t("admin.users.create_error_not_made") });
  expect(calls).toContain("auth.deleteUser");
  expect(args["auth.deleteUser"][0]).toBe(NEW_ID);
  expect(calls).not.toContain("rpc:log_admin_event");
  expect(calls).not.toContain("rpc:move_student");
});

test("if the clean-up fails too, the answer is still that the account was not made", async () => {
  world.recordsError = { code: "XX000", message: "boom" };
  world.deleteError = { name: "AuthApiError", status: 500 };
  const result = await actions.createUser(null, form(student));
  expect(result).toEqual({ ok: false, message: t("admin.users.create_error_not_made") });
});

test("a login that turns out to have a profile is never deleted, even when step 2 fails", async () => {
  // The profile appears between our first check and the failure (two admins at once).
  world.appearOnCheck = 2;
  world.recordsError = { code: "23505", message: "duplicate key" };
  const result = await actions.createUser(null, form(student));
  expect(result?.ok).toBe(false);
  expect(calls).toContain("admin.rpc:create_user_records");
  expect(calls).not.toContain("auth.deleteUser");
});

test("an existing person is not changed: a login that already has a profile stops everything", async () => {
  // inviteUserByEmail can succeed for someone invited earlier. They already have a profile.
  world.profiles.add(NEW_ID);
  const result = await actions.createUser(null, form(student));
  expect(result).toEqual({ ok: false, message: t("admin.users.create_error_exists") });
  expect(calls).not.toContain("admin.rpc:create_user_records");
  expect(calls).not.toContain("auth.deleteUser");
  expect(calls).not.toContain("auth.updateUserById");
  expect(calls).not.toContain("rpc:log_admin_event");
  expect(calls).not.toContain("rpc:move_student");
});

test("an email Auth already knows creates nothing and deletes nothing", async () => {
  world.createUserResult = { data: { user: null }, error: { name: "AuthApiError", status: 422, code: "email_exists" } };
  const result = await actions.createUser(null, form({ ...student, firstPassword: "temporary" }));
  expect(result).toEqual({ ok: false, message: t("admin.users.create_error_exists") });
  expect(calls).not.toContain("admin.rpc:create_user_records");
  expect(calls).not.toContain("auth.deleteUser");
});

test("a student address that is already in the contacts never reaches Auth", async () => {
  world.contactEmails.add("parent+riya@example.com");
  const result = await actions.createUser(null, form(student));
  expect(result).toEqual({ ok: false, message: t("admin.users.create_error_exists") });
  expect(calls.some((call) => call.startsWith("auth."))).toBe(false);
});

test("if the class can't be set, the account stays and the admin is told to use the Classes page", async () => {
  world.moveError = { code: "P0001", message: "section_archived" };
  const result = await actions.createUser(null, form(student));
  expect(result).toMatchObject({ ok: true, data: { classMissing: true } });
  expect((result as any).data.message).toContain("Classes page");
  expect(calls).not.toContain("auth.deleteUser");
});

test("teachers get no contact record and no class", async () => {
  await actions.createUser(null, form({ ...student, role: "teacher" }));
  expect(args["admin.rpc:create_user_records"][0].p_contacts).toBeNull();
  expect(calls).not.toContain("rpc:move_student");
});

// Temporary password for someone who has an account ----------------------------------------------

test("the temporary password flow sets the flag before it sets the password", async () => {
  world.profiles.add(NEW_ID);
  const result = await actions.setTemporaryPassword(null, form({ userId: NEW_ID }));
  expect(result?.ok).toBe(true);
  const order = calls.filter((call) => call.startsWith("admin.rpc:") || call === "auth.updateUserById");
  expect(order).toEqual(["admin.rpc:require_password_change", "admin.rpc:approve_password_change", "auth.updateUserById"]);
  expect(args["admin.rpc:require_password_change"][0]).toMatchObject({ p_actor: ADMIN, p_user_id: NEW_ID });
  const password = (result as any).data.password;
  expect(args["auth.updateUserById"][0]).toEqual({ id: NEW_ID, attributes: { password, email_confirm: true } });
  expect(JSON.stringify(args["admin.rpc:require_password_change"])).not.toContain(password);
});

test("if the flag can't be set, the password is not set", async () => {
  world.profiles.add(NEW_ID);
  world.requireError = { code: "P0001", message: "not_found" };
  const result = await actions.setTemporaryPassword(null, form({ userId: NEW_ID }));
  expect(result?.ok).toBe(false);
  expect(calls).not.toContain("auth.updateUserById");
});

test("if the password can't be set after the flag, the admin is told to try again", async () => {
  world.profiles.add(NEW_ID);
  world.updateUserError = { name: "AuthApiError", status: 500 };
  const result = await actions.setTemporaryPassword(null, form({ userId: NEW_ID }));
  expect(result).toEqual({ ok: false, message: t("admin.users.temp_password_error").replace(/\{name\}/g, "Riya Nair") });
});

test("an admin can't set a temporary password on their own account", async () => {
  const result = await actions.setTemporaryPassword(null, form({ userId: ADMIN }));
  expect(result).toEqual({ ok: false, message: t("admin.users.temp_password_error_own") });
  expect(calls.filter((call) => call.startsWith("admin.rpc") || call.startsWith("auth."))).toEqual([]);
});

test("ticking 'cannot receive mail' marks the address, and leaving it empty changes nothing", async () => {
  world.profiles.add(NEW_ID);
  await actions.setTemporaryPassword(null, form({ userId: NEW_ID, cannotReceiveMail: "on" }));
  await actions.setTemporaryPassword(null, form({ userId: NEW_ID }));
  expect(args["admin.rpc:require_password_change"][0].p_email_deliverable).toBe(false);
  expect(args["admin.rpc:require_password_change"][1].p_email_deliverable).toBeUndefined();
});

// Login email -------------------------------------------------------------------------------------

test("a login email change is approved first, then made", async () => {
  world.profiles.add(NEW_ID);
  const result = await actions.changeLoginEmail(null, form({ userId: NEW_ID, email: "New@Example.com" }));
  expect(result?.ok).toBe(true);
  expect(calls.filter((call) => call === "admin.rpc:approve_email_change" || call === "auth.updateUserById")).toEqual([
    "admin.rpc:approve_email_change",
    "auth.updateUserById",
  ]);
  expect(args["admin.rpc:approve_email_change"][0]).toEqual({ p_actor: ADMIN, p_user_id: NEW_ID, p_new_email: "new@example.com" });
  expect(args["auth.updateUserById"][0]).toEqual({
    id: NEW_ID,
    attributes: { email: "new@example.com", email_confirm: true },
  });
});

test("our trigger's refusal (status 500, no code) shows the refused text, without the address", async () => {
  world.profiles.add(NEW_ID);
  world.updateUserError = { name: "AuthRetryableFetchError", status: 500, message: "boom" };
  const result = await actions.changeLoginEmail(null, form({ userId: NEW_ID, email: "new@example.com" }));
  expect(result).toEqual({ ok: false, message: t("admin.users.email_change_refused") });
  expect((result as any).message).not.toContain("new@example.com");
});

test("a taken address says so", async () => {
  world.profiles.add(NEW_ID);
  world.updateUserError = { name: "AuthApiError", status: 422, code: "email_exists" };
  const result = await actions.changeLoginEmail(null, form({ userId: NEW_ID, email: "new@example.com" }));
  expect(result).toEqual({ ok: false, message: t("admin.users.create_error_exists") });
});

// Status -------------------------------------------------------------------------------------------

test("a refused status change shows the not-allowed text, and nothing is banned in Auth", async () => {
  world.profiles.add(NEW_ID);
  world.statusError = { code: "P0001", message: "not_allowed" };
  const result = await actions.changeStatus(null, form({ userId: NEW_ID, status: "suspended", reason: "x" }));
  expect(result).toEqual({ ok: false, message: t("admin.users.error_not_allowed") });
  expect(calls.filter((call) => call.startsWith("auth."))).toEqual([]);
});

test("pausing goes to the person's page, and turning back on stays put", async () => {
  world.profiles.add(NEW_ID);
  await expect(actions.changeStatus(null, form({ userId: NEW_ID, status: "suspended" }))).rejects.toThrow(
    `redirect:/admin/users/${NEW_ID}?done=suspended`,
  );
  expect(args["rpc:set_user_status"][0]).toMatchObject({ p_user_id: NEW_ID, p_status: "suspended" });
  const back = await actions.turnBackOn(null, form({ userId: NEW_ID }));
  expect(back).toMatchObject({ ok: true });
  expect(args["rpc:set_user_status"][1]).toMatchObject({ p_status: "active" });
});

// Mail -----------------------------------------------------------------------------------------------

test("a reset is refused for an address that can't receive mail", async () => {
  world.profiles.add(NEW_ID);
  world.flags = [{ user_id: NEW_ID, must_change_password: true, email_deliverable: false }];
  world.authUser = { email: "riya@example.com", email_confirmed_at: "2026-12-01T00:00:00Z" };
  const result = await actions.sendPasswordReset(null, form({ userId: NEW_ID }));
  expect(result).toEqual({ ok: false, message: t("admin.users.error_no_mail") });
  expect(calls).not.toContain("auth.reset");
});

test("a reset is sent to someone who can receive mail", async () => {
  world.profiles.add(NEW_ID);
  world.authUser = { email: "riya@example.com", email_confirmed_at: "2026-12-01T00:00:00Z" };
  const result = await actions.sendPasswordReset(null, form({ userId: NEW_ID }));
  expect(result?.ok).toBe(true);
  expect(calls).toContain("auth.reset");
});

test("an invite is resent only to someone who has not chosen a password yet", async () => {
  world.profiles.add(NEW_ID);
  world.authUser = { email: "riya@example.com", email_confirmed_at: "2026-12-01T00:00:00Z" };
  expect((await actions.resendInvite(null, form({ userId: NEW_ID })))?.ok).toBe(false);
  expect(calls).not.toContain("auth.invite");

  world.authUser = { email: "riya@example.com" };
  const result = await actions.resendInvite(null, form({ userId: NEW_ID }));
  expect(result?.ok).toBe(true);
  expect(calls).toContain("auth.invite");
  expect(args["rpc:log_admin_event"][0]).toEqual({ p_action: "user.invite_sent", p_target_user: NEW_ID });
});

// Who may call -------------------------------------------------------------------------------------

test("every action refuses someone who is not an admin, before it touches the database", async () => {
  vi.mocked(requireRole).mockRejectedValue(new Error("forbidden"));
  const body = form({ userId: NEW_ID, studentId: NEW_ID, status: "suspended", email: "a@example.com" });
  const all = [
    actions.createUser,
    actions.resendInvite,
    actions.sendPasswordReset,
    actions.setTemporaryPassword,
    actions.changeLoginEmail,
    actions.renameUser,
    actions.saveContacts,
    actions.saveConsent,
    actions.changeStatus,
    actions.turnBackOn,
  ];
  for (const action of all) {
    await expect((action as any)(null, body)).rejects.toThrow("forbidden");
  }
  expect(createClient).not.toHaveBeenCalled();
  expect(createAdminClient).not.toHaveBeenCalled();
  expect(vi.mocked(requireRole).mock.calls.every((call) => call.length === 1 && call[0] === "admin")).toBe(true);
});

test("renaming and contacts use the signed-in admin's client, so row policies apply", async () => {
  const renamed = await actions.renameUser(null, form({ userId: NEW_ID, fullName: "Riya N", firstName: "Riya" }));
  expect(renamed?.ok).toBe(true);
  expect(args["update:profiles"][0]).toEqual({ full_name: "Riya N", first_name: "Riya" });
  const saved = await actions.saveContacts(null, form({ studentId: NEW_ID, guardianPhone: "90000 00002" }));
  expect(saved?.ok).toBe(true);
  expect(createAdminClient).not.toHaveBeenCalled();
});
