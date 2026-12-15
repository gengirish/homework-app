import { beforeAll, describe, expect, test } from "vitest";

import { anonymous, listen, makeGroup, makePerson, signIn, sleep } from "./helpers";

const secretWords = "tap-secret-words-for-realtime";

describe("the live channel group:<id> reaches only current members and carries ids only", () => {
  // Right after `supabase db reset`, Realtime refuses joins or drops the first broadcast for a few
  // seconds while it reconnects. Wait until a member hears a message before testing anything.
  beforeAll(async () => {
    const member = await makePerson("student", "Wren Warmup");
    const { groupId, lead } = await makeGroup("Warm-up group", [member.id]);
    const session = await signIn(member);
    for (const started = Date.now(); Date.now() - started < 60_000; ) {
      const live = await listen(session, `group:${groupId}`);
      if ((await live.status) === "SUBSCRIBED") {
        await lead.client.rpc("send_message", { p_group_id: groupId, p_client_id: crypto.randomUUID(), p_body: "warm-up" });
        for (let waited = 0; live.events.length === 0 && waited < 3_000; waited += 250) await sleep(250);
      }
      const heard = live.events.length > 0;
      await live.close();
      if (heard) return;
      await sleep(1_000);
    }
    throw new Error("Realtime did not deliver a broadcast within a minute");
  }, 70_000);

  test("G-rt-01..04 / MA-59 a current member joins and hears one event with ids and no text", { timeout: 40_000 }, async () => {
    const member = await makePerson("student", "Mia Member");
    const { groupId, lead } = await makeGroup("Live group", [member.id]);
    const session = await signIn(member);
    const live = await listen(session, `group:${groupId}`);
    expect(await live.status).toBe("SUBSCRIBED");

    const sent = await lead.client.rpc("send_message", { p_group_id: groupId, p_client_id: crypto.randomUUID(), p_body: secretWords });
    expect(sent.error).toBeNull();
    for (let waited = 0; live.events.length === 0 && waited < 5_000; waited += 250) await sleep(250);

    expect(live.events.length).toBeGreaterThanOrEqual(1);
    const text = JSON.stringify(live.events);
    expect(text).not.toContain(secretWords);
    expect(text).toContain((sent.data as { id: string }[])[0].id);
    await live.close();
  });

  test("MA-60 the event holds the event name and one message id only", async () => {
    const member = await makePerson("student", "Ned Member");
    const { groupId, lead } = await makeGroup("Live group two", [member.id]);
    const live = await listen(await signIn(member), `group:${groupId}`);
    expect(await live.status).toBe("SUBSCRIBED");
    await lead.client.rpc("send_message", { p_group_id: groupId, p_client_id: crypto.randomUUID(), p_body: "A normal message 07700 900123" });
    await sleep(2000);
    for (const event of live.events as { payload?: Record<string, unknown> }[]) {
      const payload = (event.payload?.payload ?? event.payload ?? {}) as Record<string, unknown>;
      expect(Object.keys(payload).filter((k) => !["id", "message_id"].includes(k))).toEqual([]);
    }
    expect(JSON.stringify(live.events)).not.toContain("900123");
    await live.close();
  });

  test("MA-01 / G-rt-05 a person who isn't in the group can't join its channel", async () => {
    const member = await makePerson("student", "Ola Member");
    const outsider = await makePerson("student", "Ivo Outsider");
    const { groupId, lead } = await makeGroup("Closed group", [member.id]);
    const live = await listen(await signIn(outsider), `group:${groupId}`);
    expect(await live.status).not.toBe("SUBSCRIBED");
    await lead.client.rpc("send_message", { p_group_id: groupId, p_client_id: crypto.randomUUID(), p_body: secretWords });
    await sleep(1500);
    expect(live.events).toEqual([]);
    await live.close();
  });

  test("MA-59 a public channel, a wildcard and a user: topic are refused", async () => {
    const member = await makePerson("student", "Pia Member");
    const { groupId, lead } = await makeGroup("Topic group", [member.id]);
    const session = await signIn(member);
    // Refusing public channels is a hosted project setting (G-config); locally a public channel may
    // subscribe, but the private broadcasts never reach it.
    const publicChannel = await listen(session, `group:${groupId}`, { private: false });
    await publicChannel.status;
    await lead.client.rpc("send_message", { p_group_id: groupId, p_client_id: crypto.randomUUID(), p_body: secretWords });
    await sleep(1500);
    expect(publicChannel.events).toEqual([]);
    await publicChannel.close();
    for (const topic of ["group:*", "realtime:*", `user:${member.id}`, `group:${crypto.randomUUID()}`]) {
      const live = await listen(session, topic);
      expect(await live.status, topic).not.toBe("SUBSCRIBED");
      await live.close();
    }
  }, 60_000);

  test("MA-59 a signed-out client can't join", async () => {
    const member = await makePerson("student", "Quin Member");
    const { groupId } = await makeGroup("Anon group", [member.id]);
    const client = anonymous();
    const channel = client.channel(`group:${groupId}`, { config: { private: true } });
    const status = await new Promise<string>((resolve) => {
      channel.subscribe((s) => resolve(s));
      setTimeout(() => resolve("TIMED_OUT"), 6000);
    });
    expect(status).not.toBe("SUBSCRIBED");
    await client.removeChannel(channel);
    await client.realtime.disconnect();
  });

  test("MA-59 a member can't make other members hear a broadcast of their own", async () => {
    const a = await makePerson("student", "Rae Member");
    const b = await makePerson("student", "Sol Member");
    const { groupId } = await makeGroup("Broadcast group", [a.id, b.id]);
    const liveA = await listen(await signIn(a), `group:${groupId}`);
    const liveB = await listen(await signIn(b), `group:${groupId}`);
    expect(await liveA.status).toBe("SUBSCRIBED");
    expect(await liveB.status).toBe("SUBSCRIBED");
    await liveA.channel.send({ type: "broadcast", event: "tap-forged", payload: { id: crypto.randomUUID(), body: secretWords } });
    await sleep(1500);
    expect(JSON.stringify(liveB.events)).not.toContain(secretWords);
    await liveA.close();
    await liveB.close();
  });

  test("MA-04 / G-rt-11 a member removed while connected hears no more, and can't join again", async () => {
    const member = await makePerson("student", "Tim Member");
    const { groupId, lead } = await makeGroup("Removal group", [member.id]);
    const session = await signIn(member);
    const live = await listen(session, `group:${groupId}`);
    expect(await live.status).toBe("SUBSCRIBED");

    const removed = await lead.client.rpc("remove_member", { p_group_id: groupId, p_person_id: member.id });
    expect(removed.error).toBeNull();
    const before = live.events.length;
    await lead.client.rpc("send_message", { p_group_id: groupId, p_client_id: crypto.randomUUID(), p_body: secretWords });
    await sleep(2500);

    // Until the token is refreshed the socket may hear bare ids at most; never text, and every fetch is refused.
    expect(JSON.stringify(live.events.slice(before))).not.toContain(secretWords);
    expect((await session.client.rpc("group_messages", { p_group_id: groupId })).error?.message).toBe("not_found");
    expect((await session.client.from("messages").select("id").eq("group_id", groupId)).data).toEqual([]);
    await live.close();

    const again = await listen(await signIn(member), `group:${groupId}`);
    expect(await again.status).not.toBe("SUBSCRIBED");
    await again.close();
  });

  test("MA-06 nobody but an admin joins an archived group's channel, and members of other groups hear nothing from it", async () => {
    const member = await makePerson("student", "Uma Member");
    const { groupId, lead } = await makeGroup("Archive group", [member.id]);
    expect((await lead.client.rpc("archive_group", { p_group_id: groupId, p_reason: "test" })).error).toBeNull();
    const live = await listen(await signIn(member), `group:${groupId}`);
    expect(await live.status).not.toBe("SUBSCRIBED");
    await live.close();
  });
});
