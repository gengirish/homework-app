// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/copy";

const mocks = vi.hoisted(() => {
  const order: string[] = [];
  return {
    order,
    account: { id: "", is_lead: true, role: "admin" as const, status: "active" as const },
    person: null as unknown,
    createUser: vi.fn(),
    deleteUser: vi.fn(),
    updateUserById: vi.fn(),
    adminRpc: vi.fn(),
    userRpc: vi.fn(),
    update: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/auth/session", () => ({ requireRole: async () => mocks.account }));
vi.mock("@/lib/server-env", () => ({ loginEmailDomain: () => "login.example.com" }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { createUser: mocks.createUser, deleteUser: mocks.deleteUser, updateUserById: mocks.updateUserById } },
    rpc: mocks.adminRpc,
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: mocks.userRpc,
    from: (table: string) => ({
      update: (values: unknown) => {
        mocks.update(table, values);
        const chain = { eq: () => chain, select: () => chain, single: async () => ({ data: {}, error: null }) };
        return chain;
      },
    }),
  }),
}));
vi.mock("./queries", () => ({
  getPerson: async () => mocks.person,
  getPeople: async () => [],
}));

import {
  changeLead,
  changeLoginId,
  changeStatus,
  createPerson,
  editPerson,
  resetPassword,
} from "./actions";

const LEAD = "11111111-1111-4111-8111-111111111111";
const NEW_USER = "33333333-3333-4333-8333-333333333333";
const OTHER = "44444444-4444-4444-8444-444444444444";
const STUDENT = "55555555-5555-4555-8555-555555555555";

const form = (values: Record<string, string | string[]>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value)) for (const item of value) data.append(key, item);
    else data.append(key, value);
  }
  return data;
};

const person = (role: "teacher" | "admin" | "student" | "parent", id = OTHER) => ({
  person_id: id,
  role,
  full_name: "Test Person",
  display_name: "Test",
  status: "active",
  is_lead: false,
  phone: "+447700900123",
  login_suffix: null,
  email: "someone@example.com",
  created_at: "2026-12-15T00:00:00Z",
});

const newPerson = {
  role: "teacher",
  fullName: "Anil Kumar",
  displayName: "",
  country: "GB",
  phone: "07700 900123",
  email: "",
  password: "mango-4821",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.order.length = 0;
  mocks.account.id = LEAD;
  mocks.account.is_lead = true;
  mocks.person = person("teacher");
  mocks.createUser.mockImplementation(async () => {
    mocks.order.push("createUser");
    return { data: { user: { id: NEW_USER } }, error: null };
  });
  mocks.deleteUser.mockImplementation(async () => {
    mocks.order.push("deleteUser");
    return { data: {}, error: null };
  });
  mocks.updateUserById.mockImplementation(async () => {
    mocks.order.push("updateUserById");
    return { data: {}, error: null };
  });
  mocks.adminRpc.mockImplementation(async (name: string) => {
    mocks.order.push(name);
    return { data: null, error: null };
  });
  mocks.userRpc.mockImplementation(async (name: string) => {
    mocks.order.push(name);
    return { data: null, error: null };
  });
});

describe("createPerson", () => {
  it("makes the Auth login first, then the records, and shows the password once", async () => {
    const result = await createPerson(null, form(newPerson));
    expect(result.ok).toBe(true);
    expect(mocks.order).toEqual(["createUser", "create_user_records"]);
    expect(mocks.createUser).toHaveBeenCalledWith({
      email: "447700900123@login.example.com",
      password: "mango-4821",
      email_confirm: true,
    });
    expect(mocks.adminRpc).toHaveBeenCalledWith(
      "create_user_records",
      expect.objectContaining({
        p_actor: LEAD,
        p_user_id: NEW_USER,
        p_role: "teacher",
        p_full_name: "Anil Kumar",
        p_display_name: "Anil Kumar",
        p_is_lead: false,
        p_phone: "+447700900123",
      }),
    );
    if (result.ok) expect(result.data.password).toBe("mango-4821");
  });

  it("never sends the internal Auth address back to the browser", async () => {
    const created = await createPerson(null, form(newPerson));
    const refused = await createPerson(null, form({ ...newPerson, password: "short" }));
    mocks.createUser.mockResolvedValueOnce({ data: { user: null }, error: { code: "email_exists" } });
    const taken = await createPerson(null, form(newPerson));
    for (const result of [created, refused, taken]) {
      const text = JSON.stringify(result);
      expect(text).not.toContain("login.example.com");
      expect(text).not.toContain("447700900123@");
    }
  });

  it("deletes the new Auth login when the records fail, and keeps the number out of the message", async () => {
    mocks.adminRpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "invalid_value: x" } });
    const result = await createPerson(null, form(newPerson));
    expect(result.ok).toBe(false);
    expect(mocks.order).toEqual(["createUser", "deleteUser"]);
    expect(mocks.deleteUser).toHaveBeenCalledWith(NEW_USER);
    expect(JSON.stringify(result)).not.toContain("7700");
  });

  it("answers a taken login ID with phone_taken, from Auth or from the database", async () => {
    mocks.createUser.mockResolvedValueOnce({ data: { user: null }, error: { code: "email_exists" } });
    const fromAuth = await createPerson(null, form(newPerson));
    expect(fromAuth).toMatchObject({ ok: false, message: t("people.form.err.phone_taken") });
    expect(mocks.adminRpc).not.toHaveBeenCalled();

    mocks.adminRpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "phone_taken" } });
    const fromDatabase = await createPerson(null, form(newPerson));
    expect(fromDatabase).toMatchObject({ ok: false, message: t("people.form.err.phone_taken") });
    expect(mocks.deleteUser).toHaveBeenCalledWith(NEW_USER);
  });

  it("does not let a coordinator make an admin or a lead", async () => {
    mocks.account.is_lead = false;
    const admin = await createPerson(null, form({ ...newPerson, role: "admin", password: "a-long-password-1" }));
    const lead = await createPerson(null, form({ ...newPerson, role: "admin", isLead: "on", password: "a-long-password-1" }));
    for (const result of [admin, lead]) {
      expect(result).toMatchObject({ ok: false, message: t("people.form.err.role_not_allowed") });
    }
    expect(mocks.createUser).not.toHaveBeenCalled();
  });

  it("asks for 12 characters when the new person is an admin", async () => {
    const short = await createPerson(null, form({ ...newPerson, role: "admin", password: "mango-4821" }));
    expect(short).toMatchObject({ ok: false, fields: { password: t("people.form.password.admin_rule") } });
    expect(mocks.createUser).not.toHaveBeenCalled();

    const long = await createPerson(null, form({ ...newPerson, role: "admin", isLead: "on", password: "mango-river-4821" }));
    expect(long.ok).toBe(true);
    expect(mocks.adminRpc).toHaveBeenCalledWith("create_user_records", expect.objectContaining({ p_role: "admin", p_is_lead: true }));
  });

  it("links the ticked students for a parent, and a lead flag is dropped for other roles", async () => {
    const result = await createPerson(null, form({ ...newPerson, role: "parent", isLead: "on", "studentIds[]": [STUDENT] }));
    expect(result.ok).toBe(true);
    expect(mocks.userRpc).toHaveBeenCalledWith("link_parent", { p_parent_id: NEW_USER, p_student_id: STUDENT });
    expect(mocks.adminRpc).toHaveBeenCalledWith("create_user_records", expect.objectContaining({ p_is_lead: false }));
  });
});

describe("resetPassword", () => {
  it("approves the change before setting it, then drops push subscriptions", async () => {
    const result = await resetPassword(null, form({ personId: OTHER, password: "tiger-1234" }));
    expect(result).toMatchObject({ ok: true, data: { password: "tiger-1234" } });
    expect(mocks.order).toEqual(["approve_password_change", "updateUserById", "drop_push_subscriptions"]);
    expect(mocks.adminRpc).toHaveBeenCalledWith("approve_password_change", { p_actor: LEAD, p_user_id: OTHER });
    expect(mocks.updateUserById).toHaveBeenCalledWith(OTHER, { password: "tiger-1234" });
    expect(mocks.adminRpc).toHaveBeenCalledWith("drop_push_subscriptions", { p_actor: LEAD, p_user_id: OTHER });
  });

  it("withdraws the approval when Auth refuses the new password", async () => {
    mocks.updateUserById.mockImplementationOnce(async () => {
      mocks.order.push("updateUserById");
      return { data: null, error: { code: "weak_password", status: 422 } };
    });
    const result = await resetPassword(null, form({ personId: OTHER, password: "tiger-1234" }));
    expect(result.ok).toBe(false);
    expect(mocks.adminRpc).toHaveBeenCalledWith("withdraw_password_change", { p_user_id: OTHER });
    expect(mocks.adminRpc).not.toHaveBeenCalledWith("drop_push_subscriptions", expect.anything());
  });

  it("changes nothing when approval is refused", async () => {
    mocks.adminRpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "not_found" } });
    const result = await resetPassword(null, form({ personId: OTHER, password: "tiger-1234" }));
    expect(result.ok).toBe(false);
    expect(mocks.updateUserById).not.toHaveBeenCalled();
  });

  it("asks for 12 characters for an admin, before approving anything", async () => {
    mocks.person = person("admin");
    const result = await resetPassword(null, form({ personId: OTHER, password: "tiger-1234" }));
    expect(result).toMatchObject({ ok: false, fields: { password: t("people.form.password.admin_rule") } });
    expect(mocks.adminRpc).not.toHaveBeenCalled();
  });

  it("does not let a coordinator reset an admin, or anyone reset themselves", async () => {
    mocks.account.is_lead = false;
    mocks.person = person("admin");
    const admin = await resetPassword(null, form({ personId: OTHER, password: "tiger-river-1234" }));
    expect(admin).toMatchObject({ ok: false, message: t("people.reset.err_admin_by_coordinator") });

    mocks.account.is_lead = true;
    mocks.person = person("teacher", LEAD);
    const own = await resetPassword(null, form({ personId: LEAD, password: "tiger-1234" }));
    expect(own).toMatchObject({ ok: false, message: t("people.reset.err_own") });
    expect(mocks.adminRpc).not.toHaveBeenCalled();
  });

  it("does not report success if push subscriptions could not be dropped", async () => {
    mocks.adminRpc.mockResolvedValueOnce({ data: null, error: null });
    mocks.adminRpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "not_found" } });
    const result = await resetPassword(null, form({ personId: OTHER, password: "tiger-1234" }));
    expect(result.ok).toBe(false);
  });
});

describe("changeStatus", () => {
  it("calls set_user_status, which ends their sessions, and returns to the person", async () => {
    await expect(
      changeStatus(null, form({ personId: OTHER, status: "suspended", reason: "Left the class" })),
    ).rejects.toThrow(`REDIRECT /admin/people/${OTHER}?done=suspended`);
    expect(mocks.userRpc).toHaveBeenCalledWith("set_user_status", {
      p_user_id: OTHER,
      p_status: "suspended",
      p_reason: "Left the class",
    });
  });

  it("does not let a coordinator act on an admin, or anyone on themselves", async () => {
    mocks.account.is_lead = false;
    mocks.person = person("admin");
    expect(await changeStatus(null, form({ personId: OTHER, status: "suspended" }))).toMatchObject({
      ok: false,
      message: t("people.suspend.err_lead"),
    });
    mocks.person = person("teacher", LEAD);
    expect(await changeStatus(null, form({ personId: LEAD, status: "deactivated" }))).toMatchObject({
      ok: false,
      message: t("people.deactivate.err_self"),
    });
    expect(mocks.userRpc).not.toHaveBeenCalled();
  });

  it("explains a refusal from the database without showing its message", async () => {
    mocks.userRpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "not_allowed" } });
    const result = await changeStatus(null, form({ personId: OTHER, status: "suspended" }));
    expect(result).toMatchObject({ ok: false, message: t("people.suspend.err") });
  });
});

describe("changeLead", () => {
  it("is for leads only, and only for an admin", async () => {
    mocks.account.is_lead = false;
    mocks.person = person("admin");
    expect(await changeLead(null, form({ personId: OTHER, isLead: "on" }))).toMatchObject({
      ok: false,
      message: t("people.admin.err_lead_only"),
    });
    mocks.account.is_lead = true;
    mocks.person = person("teacher");
    expect((await changeLead(null, form({ personId: OTHER, isLead: "on" }))).ok).toBe(false);
    expect(mocks.userRpc).not.toHaveBeenCalled();
  });

  it("makes and unmakes a lead through set_lead", async () => {
    mocks.person = person("admin");
    await expect(changeLead(null, form({ personId: OTHER, isLead: "on" }))).rejects.toThrow("done=lead");
    expect(mocks.userRpc).toHaveBeenCalledWith("set_lead", { p_user_id: OTHER, p_is_lead: true });
    await expect(changeLead(null, form({ personId: OTHER }))).rejects.toThrow("done=unlead");
    expect(mocks.userRpc).toHaveBeenCalledWith("set_lead", { p_user_id: OTHER, p_is_lead: false });
  });
});

describe("changeLoginId", () => {
  it("approves in the database, then changes the Auth address, and never puts it on the page", async () => {
    let thrown: unknown;
    try {
      await changeLoginId(null, form({ personId: OTHER, country: "GB", phone: "07700 900456 b" }));
    } catch (error) {
      thrown = error;
    }
    expect(mocks.order).toEqual(["approve_login_change", "updateUserById"]);
    expect(mocks.adminRpc).toHaveBeenCalledWith("approve_login_change", {
      p_actor: LEAD,
      p_user_id: OTHER,
      p_new_phone: "+447700900456",
      p_new_suffix: "b",
    });
    expect(mocks.updateUserById).toHaveBeenCalledWith(OTHER, { email: "447700900456b@login.example.com" });
    expect(String(thrown)).toBe(`Error: REDIRECT /admin/people/${OTHER}?done=login`);
  });

  it("gives phone_taken when the number is taken, and does not touch Auth", async () => {
    mocks.adminRpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "phone_taken" } });
    const result = await changeLoginId(null, form({ personId: OTHER, country: "GB", phone: "07700 900456" }));
    expect(result).toMatchObject({ ok: false, message: t("people.form.err.phone_taken") });
    expect(mocks.updateUserById).not.toHaveBeenCalled();
  });
});

describe("editPerson", () => {
  it("updates names and email with the user's own client", async () => {
    const result = await editPerson(null, form({ personId: OTHER, fullName: "Anil K", displayName: "", email: "new@example.com" }));
    expect(result.ok).toBe(true);
    expect(mocks.update).toHaveBeenCalledWith("profiles", { full_name: "Anil K", display_name: "Anil K" });
    expect(mocks.update).toHaveBeenCalledWith("person_contacts", { email: "new@example.com" });
  });

  it("leaves an admin's record alone for a coordinator, apart from their own names", async () => {
    mocks.account.is_lead = false;
    mocks.person = person("admin");
    expect((await editPerson(null, form({ personId: OTHER, fullName: "X", displayName: "" }))).ok).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();

    mocks.person = person("admin", LEAD);
    const own = await editPerson(null, form({ personId: LEAD, fullName: "X", displayName: "", email: "other@example.com" }));
    expect(own.ok).toBe(true);
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith("profiles", expect.anything());
  });
});
