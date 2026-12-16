import { describe, expect, test } from "vitest";

import { changePasswordForm, signInForm } from "./auth";
import { loginEmail, toLoginId } from "./fields";
import { addMembersForm, groupFilters, groupForm } from "./groups";
import { exportForm, hideMessageForm, sendMessageForm } from "./messages";
import { createPersonForm, editPersonForm, peopleFilters } from "./people";
import { claimedPush, pushSubscriptionForm } from "./push";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const fieldsOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((issue) => issue.path[0]);

describe("login IDs (M2)", () => {
  test.each([
    ["GB", "07700 900123", "+447700900123"],
    ["GB", "+44 7700 900123", "+447700900123"],
    ["GB", "07700-900-123 b", "+447700900123b"],
    ["GB", "07700900123B", "+447700900123b"],
    ["AE", "050 123 4567", "+971501234567"],
    ["IN", "98765 43210", "+919876543210"],
    ["US", "(201) 555-0123", "+12015550123"],
  ])("reads %s %j as %j", (country, typed, loginId) => {
    expect(toLoginId(country, typed)?.loginId).toBe(loginId);
  });

  test("keeps the phone and the letter apart", () => {
    expect(toLoginId("GB", "07700 900131 b")).toEqual({ phone: "+447700900131", suffix: "b", loginId: "+447700900131b" });
    expect(toLoginId("GB", "07700 900131")).toEqual({ phone: "+447700900131", suffix: null, loginId: "+447700900131" });
  });

  test.each([
    ["GB", ""],
    ["GB", "12345"],
    ["GB", "nine zero"],
    ["GB", "07700 900123 bc"],
    ["XX", "07700 900123"],
  ])("refuses %s %j", (country, typed) => {
    expect(toLoginId(country, typed)).toBeNull();
  });

  test("the Auth address has no plus and keeps the letter", () => {
    expect(loginEmail("+447700900131b", "login.example.com")).toBe("447700900131b@login.example.com");
  });
});

describe("sign in", () => {
  test("gives the login ID with the password", () => {
    const parsed = signInForm.parse({ country: "GB", phone: "07700 900121", password: "messaging-local-1" });
    expect(parsed).toMatchObject({ loginId: "+447700900121", password: "messaging-local-1" });
  });

  test("marks an empty or impossible number on the number box", () => {
    expect(fieldsOf(signInForm.safeParse({ country: "GB", phone: "", password: "x" }))).toContain("phone");
    expect(fieldsOf(signInForm.safeParse({ country: "GB", phone: "123", password: "x" }))).toContain("phone");
    expect(fieldsOf(signInForm.safeParse({ country: "GB", phone: "07700 900121", password: "" }))).toEqual(["password"]);
  });

  test("a new password must be long enough, typed twice and different", () => {
    const ok = { current: "old-password", password: "new-password", repeat: "new-password" };
    expect(changePasswordForm.safeParse(ok).success).toBe(true);
    expect(fieldsOf(changePasswordForm.safeParse({ ...ok, password: "short", repeat: "short" }))).toEqual(["password"]);
    expect(fieldsOf(changePasswordForm.safeParse({ ...ok, repeat: "other-password" }))).toEqual(["repeat"]);
    expect(fieldsOf(changePasswordForm.safeParse({ ...ok, current: "new-password" }))).toEqual(["password"]);
  });
});

describe("people", () => {
  const person = {
    role: "parent",
    fullName: " Sunita Kapoor ",
    displayName: "",
    country: "GB",
    phone: "07700 900131",
    email: " Sunita.Kapoor@Example.com ",
    password: "first-password",
  };

  test("an empty display name uses the full name, and emails are lower case", () => {
    expect(createPersonForm.parse(person)).toMatchObject({
      fullName: "Sunita Kapoor",
      displayName: "Sunita Kapoor",
      email: "sunita.kapoor@example.com",
      loginId: "+447700900131",
      isLead: false,
      studentIds: [],
    });
  });

  test("an empty email is none, and ticked students come through", () => {
    const parsed = createPersonForm.parse({ ...person, email: "", studentIds: [id(21), id(22)] });
    expect(parsed).toMatchObject({ email: null, studentIds: [id(21), id(22)] });
  });

  test("marks a bad email, phone and role", () => {
    expect(fieldsOf(createPersonForm.safeParse({ ...person, email: "not an email" }))).toEqual(["email"]);
    expect(fieldsOf(createPersonForm.safeParse({ ...person, phone: "123" }))).toEqual(["phone"]);
    expect(fieldsOf(createPersonForm.safeParse({ ...person, role: "guest" }))).toEqual(["role"]);
  });

  test("a display name over 40 characters is refused, even when it comes from the full name", () => {
    const long = "A".repeat(41);
    expect(fieldsOf(editPersonForm.safeParse({ personId: id(1), fullName: long }))).toEqual(["displayName"]);
    expect(editPersonForm.parse({ personId: id(1), fullName: long, displayName: "Ann" }).displayName).toBe("Ann");
  });

  test("odd filters count as no filter", () => {
    expect(peopleFilters.parse({ role: "guest", status: "x", page: "-3", q: "  riya " })).toEqual({
      q: "riya",
      role: undefined,
      status: undefined,
      page: 1,
    });
  });
});

describe("groups", () => {
  test("a group needs a name, a subject and a class", () => {
    expect(groupForm.parse({ name: " Year 10 IGCSE Physics ", subjectId: id(1), classId: id(2) }).name).toBe(
      "Year 10 IGCSE Physics",
    );
    expect(fieldsOf(groupForm.safeParse({ name: "", subjectId: "", classId: "" }))).toEqual(["name", "subjectId", "classId"]);
  });

  test("adding needs at least one person", () => {
    expect(fieldsOf(addMembersForm.safeParse({ groupId: id(1) }))).toEqual(["personIds"]);
    expect(addMembersForm.parse({ groupId: id(1), parentIds: [id(31)] })).toEqual({
      groupId: id(1),
      personIds: [],
      parentIds: [id(31)],
    });
  });

  test("the archive filter is no unless it says yes", () => {
    expect(groupFilters.parse({ archived: "maybe" }).archived).toBe("no");
    expect(groupFilters.parse({ archived: "yes" }).archived).toBe("yes");
  });
});

describe("messages", () => {
  test("a message is trimmed, not empty, and 2000 characters at most", () => {
    const base = { groupId: id(1), clientId: id(9) };
    expect(sendMessageForm.parse({ ...base, body: "  Hello  " }).body).toBe("Hello");
    expect(fieldsOf(sendMessageForm.safeParse({ ...base, body: "   " }))).toEqual(["body"]);
    expect(fieldsOf(sendMessageForm.safeParse({ ...base, body: "x".repeat(2001) }))).toEqual(["body"]);
  });

  test("hiding needs a reason", () => {
    expect(fieldsOf(hideMessageForm.safeParse({ messageId: id(1), reason: " " }))).toEqual(["reason"]);
  });
});

describe("push", () => {
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "BEl6_a-b=", auth: "k9_-" }, platform: "android" };

  test("a subscription needs an https endpoint, URL-safe keys and a known platform", () => {
    expect(pushSubscriptionForm.parse(sub).platform).toBe("android");
    expect(pushSubscriptionForm.safeParse({ ...sub, endpoint: "http://fcm.googleapis.com/x" }).success).toBe(false);
    expect(pushSubscriptionForm.safeParse({ ...sub, keys: { ...sub.keys, auth: "a b" } }).success).toBe(false);
    expect(pushSubscriptionForm.safeParse({ ...sub, platform: "windows" }).success).toBe(false);
  });

  test("a claimed push carries ids, title, body and devices, nothing else", () => {
    const row = {
      outbox_id: 7,
      recipient_id: id(1),
      group_id: id(2),
      title: "IGCSE Physics",
      body: "New message",
      unread_total: 4,
      subscriptions: [{ id: id(3), endpoint: sub.endpoint, p256dh: "k", auth: "a" }],
      phone: "+447700900123",
    };
    expect(claimedPush.parse(row)).not.toHaveProperty("phone");
    expect(claimedPush.safeParse({ ...row, unread_total: -1 }).success).toBe(false);
  });
});

describe("export form (C.4)", () => {
  const base = { groupId: id(1), format: "csv", timeZone: "Asia/Dubai" };
  test("everything, or a range of days in a known time zone", () => {
    expect(exportForm.safeParse(base).success).toBe(true);
    expect(exportForm.parse(base).includeHidden).toBe(true);
    expect(exportForm.safeParse({ ...base, from: "2026-12-01", to: "2026-12-01" }).success).toBe(true);
  });
  test.each([
    [{ timeZone: "Mars/Olympus" }, "timeZone"],
    [{ format: "xlsx" }, "format"],
    [{ from: "2026-12-01" }, "to"],
    [{ from: "2026-12-02", to: "2026-12-01" }, "to"],
    [{ from: "2026-13-01", to: "2026-12-01" }, "from"],
  ])("refuses %o", (change, field) => {
    expect(fieldsOf(exportForm.safeParse({ ...base, ...change }))).toContain(field);
  });
});
