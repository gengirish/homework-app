import { describe, expect, test } from "vitest";

import { contactValues, groups, people, rest, signIn, type Person } from "./helpers";

const tables = ["profiles", "person_contacts", "parent_links", "groups", "group_members", "messages", "message_flags", "subjects", "classes", "push_subscriptions", "push_outbox", "audit_log"];
const embeds = [
  "profiles?select=*,person_contacts(*)",
  "group_members?select=*,profiles(*,person_contacts(*))",
  "messages?select=*,profiles(*)",
  "messages?select=*,message_flags(*)",
  "groups?select=*,group_members(*)",
];

/** Members are the roles whose responses must never hold anyone's phone, email or login ID. */
const members: { label: string; who: Person }[] = [
  { label: "teacher", who: people.teacher },
  { label: "student", who: people.student },
  { label: "parent", who: people.parent },
  { label: "student of another group", who: people.otherStudent },
  { label: "removed student", who: people.removedStudent },
  { label: "student of the archived group", who: people.archivedStudent },
];

function scan(body: string, forbidden: string[]) {
  return forbidden.filter((value) => body.includes(value));
}

describe("no response holds another person's phone number or email", () => {
  for (const { label, who } of members) {
    test(`MA-09 / MA-11 ${label}: tables, embeds, functions and errors`, async () => {
      const { token, client } = await signIn(who);
      // A person's own contact details come back only from my_account, which is not scanned here.
      const forbidden = contactValues([]);
      const seen: string[] = [];

      for (const table of tables) seen.push((await rest(`${table}?select=*`, token)).text);
      for (const path of embeds) seen.push((await rest(path, token)).text);
      seen.push((await rest("person_contacts?select=phone", token)).text);
      seen.push((await rest("person_contacts?select=email", token)).text);

      for (const groupId of Object.values(groups)) {
        for (const fn of ["group_people", "group_messages"]) {
          const res = await client.rpc(fn, { p_group_id: groupId });
          seen.push(JSON.stringify(res));
        }
      }
      seen.push(JSON.stringify(await client.rpc("my_groups")));
      seen.push(JSON.stringify(await client.rpc("push_health", { p_days: 7 })));
      seen.push(JSON.stringify(await client.rpc("export_group", { p_group_id: groups.physics, p_from: "2020-01-01", p_to: "2030-01-01", p_format: "csv" })));
      seen.push(JSON.stringify(await client.rpc("admin_people")));
      // errors
      seen.push(JSON.stringify(await client.rpc("send_message", { p_group_id: groups.chemistry, p_client_id: crypto.randomUUID(), p_body: "x" })));
      seen.push(JSON.stringify(await client.rpc("add_members", { p_group_id: groups.physics, p_person_ids: [people.lead.id] })));
      seen.push(JSON.stringify(await client.from("messages").insert({ group_id: groups.physics, sender_id: who.id, body: people.lead.phone })));

      expect(scan(seen.join("\n"), forbidden)).toEqual([]);
    });
  }

  test("MA-11 a person's own contact details come back only from my_account, and only their own login ID", async () => {
    const { client } = await signIn(people.student);
    const mine = JSON.stringify(await client.rpc("my_account"));
    expect(scan(mine, contactValues([people.student]))).toEqual([]);
  });

  test("MA-54 an admin's export and people lists hold no phone, email or login ID except in admin_people", async () => {
    const { client } = await signIn(people.coordinator);
    const exported = JSON.stringify(await client.rpc("export_group", { p_group_id: groups.physics, p_from: "2020-01-01", p_to: "2030-01-01", p_format: "csv" }));
    expect(scan(exported, contactValues())).toEqual([]);
    const health = JSON.stringify(await client.rpc("push_health", { p_days: 7 }));
    expect(scan(health, contactValues())).toEqual([]);
  });
});

describe("a member can't learn contact details by filtering, sorting or counting", () => {
  test("MA-12 the same empty result whatever the pattern, with and without !inner", async () => {
    const { token } = await signIn(people.teacher);
    const results = new Set<string>();
    for (const pattern of ["%2B44770090010*", "%2B97150*", "*", "%2B4477009*"]) {
      for (const inner of ["", "!inner"]) {
        const res = await rest(`profiles?select=id,person_contacts${inner}(phone)&person_contacts.phone=like.${pattern}`, token);
        results.add(`${res.status}:${res.text}`);
      }
    }
    expect(results.size).toBeLessThanOrEqual(2);
    expect([...results].join("")).not.toContain("4477009");
  });

  test("MA-12 sorting by an embedded contact column leaks no order", async () => {
    const { token } = await signIn(people.student);
    const a = await rest("group_members?select=id&order=person_contacts(phone).asc", token);
    const b = await rest("group_members?select=id&order=person_contacts(phone).desc", token);
    expect(a.text).toBe(b.text);
  });

  test("MA-13 planned and estimated counts are refused on profiles, messages and person_contacts", async () => {
    const { token } = await signIn(people.teacher);
    for (const table of ["profiles", "messages", "person_contacts"]) {
      for (const mode of ["planned", "estimated"]) {
        const res = await rest(`${table}?select=id`, token, { headers: { Prefer: `count=${mode}` } });
        expect(res.status, `${table} ${mode}`).toBe(400);
      }
    }
  });

  test("MA-13 an exact count of a table the member can't read is zero", async () => {
    const { token } = await signIn(people.teacher);
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/person_contacts?select=id`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, authorization: `Bearer ${token}`, Prefer: "count=exact" },
    });
    // Either the count is refused outright (check_request), or it counts nothing.
    if (res.status !== 400) expect(res.headers.get("content-range") ?? "").toMatch(/\*\/0$|^\*\/\*$/);
  });
});

describe("MA-48 errors carry codes and nothing else", () => {
  test("a refused call has no detail or hint holding a value", async () => {
    const { client } = await signIn(people.student);
    const calls = [
      client.rpc("hide_message", { p_message_id: crypto.randomUUID(), p_reason: "x" }),
      client.rpc("add_members", { p_group_id: groups.physics, p_person_ids: [people.otherStudent.id] }),
      client.rpc("send_message", { p_group_id: groups.physics, p_client_id: crypto.randomUUID(), p_body: "" }),
      client.rpc("create_group", { p_class_id: crypto.randomUUID(), p_name: "x", p_subject_id: crypto.randomUUID() }),
    ];
    for (const res of await Promise.all(calls)) {
      expect(res.error).not.toBeNull();
      expect(res.error?.message).toMatch(/^[a-z_]+$/);
      expect(res.error?.details ?? "").toBe("");
      expect(res.error?.hint ?? "").toBe("");
    }
  });
});
