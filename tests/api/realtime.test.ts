import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { people, server, signIn } from "./helpers";

type SignedIn = Awaited<ReturnType<typeof signIn>>;
type Event = { event: string; payload: Record<string, unknown> };

/** Joins a channel and collects what arrives. `refused` holds the reason if Supabase said no. */
async function listen({ client, token }: SignedIn, topic: string, isPrivate = true) {
  await client.realtime.setAuth(token);
  const events: Event[] = [];
  const channel = client.channel(topic, { config: { private: isPrivate } });
  channel.on("broadcast", { event: "*" }, ({ event, payload }) => events.push({ event, payload }));
  const refused = await new Promise<string | null>((resolve) => {
    channel.subscribe((status, error) =>
      resolve(status === "SUBSCRIBED" ? null : `${status} ${error?.message ?? ""}`),
    );
  });
  return { joined: refused === null, refused, events, channel };
}
/**
 * For a few seconds after it starts, Realtime accepts joins but misses events sent by the database.
 * The app must cope too: it reads the messages again after joining, and never trusts events alone.
 */
async function warmUp() {
  const [kabir, sunita] = [await signIn(people.kabir), await signIn(people.sunita)];
  const { data: chat } = await kabir.client.rpc("open_conversation", { p_other_user: people.sunita.id });
  const room = await listen(sunita, `conversation:${chat}`);
  for (let i = 0; i < 40 && room.events.length === 0; i += 1) {
    await kabir.client
      .from("messages")
      .insert({ id: crypto.randomUUID(), conversation_id: chat, body: `Hello ${i}` });
    await settle();
  }
  await sunita.client.removeAllChannels();
  if (room.events.length === 0) throw new Error("Realtime never delivered an event");
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 1500));

describe("live chat", () => {
  let chat: string;
  const open: SignedIn[] = [];
  /** A new login each time, so that one test's channels can't affect another's. */
  const enter = async (person: { id: string; email: string }) => {
    const who = await signIn(person);
    open.push(who);
    return who;
  };
  const send = (who: SignedIn, body: string) =>
    who.client.from("messages").insert({ id: crypto.randomUUID(), conversation_id: chat, body });

  beforeAll(async () => {
    await warmUp();
    const opened = await (await enter(people.riya)).client.rpc("open_conversation", {
      p_other_user: people.anil.id,
    });
    expect(opened.error).toBeNull();
    chat = opened.data as string;
  }, 90_000);
  afterAll(async () => {
    for (const who of open) await who.client.removeAllChannels();
    const admin = await signIn(people.admin);
    await admin.client.rpc("set_user_status", { p_user_id: people.riya.id, p_status: "active" });
  });

  test("M-realtime-01/10 the pair hear each other, and events hold only an id", async () => {
    const [anil, riya] = [await enter(people.anil), await enter(people.riya)];
    const room = await listen(anil, `conversation:${chat}`);
    const own = await listen(anil, `user:${people.anil.id}`);
    expect([room.joined, own.joined]).toEqual([true, true]);
    expect((await send(riya, "I have a question about question 4")).error).toBeNull();
    await expect.poll(() => room.events.length, { timeout: 8000 }).toBe(1);
    expect(room.events[0].event).toBe("message_created");
    expect(JSON.stringify(room.events)).not.toContain("question 4");
    await expect.poll(() => own.events.map((e) => e.event), { timeout: 8000 }).toContain("notification_created");
    expect(JSON.stringify(own.events)).not.toContain("question 4");
  });

  test("M-realtime-01/04/07/08 nobody else can join", async () => {
    // Realtime takes about five seconds to refuse, so these run side by side.
    const tries = [
      [people.admin, `conversation:${chat}`],
      [people.kabir, `conversation:${chat}`],
      [people.sunita, `conversation:${chat}`],
      [people.kabir, `user:${people.riya.id}`],
      [people.kabir, "conversation:*"],
      [people.kabir, "anything"],
    ] as const;
    const results = await Promise.all(
      tries.map(async ([person, topic]) => (await listen(await enter(person), topic)).refused),
    );
    for (const refused of results) expect(refused).toContain("Unauthorized");
  });

  test("M-realtime-07 a public channel with the same name hears nothing", async () => {
    const outsider = await listen(await enter(people.kabir), `conversation:${chat}`, false);
    expect((await send(await enter(people.riya), "Is the deadline on Friday?")).error).toBeNull();
    await settle();
    expect(outsider.events).toEqual([]);
  });

  test("M-realtime-03 a browser can't send on the channel", async () => {
    const room = await listen(await enter(people.anil), `conversation:${chat}`);
    const other = await listen(await enter(people.riya), `conversation:${chat}`);
    expect([room.joined, other.joined]).toEqual([true, true]);
    await other.channel.send({ type: "broadcast", event: "message_created", payload: { message_id: "fake" } });
    await settle();
    expect(room.events).toEqual([]);
  });

  test("M-hidden-05 hiding tells the student on their own channel, without the text", async () => {
    const own = await listen(await enter(people.riya), `user:${people.riya.id}`);
    const message = await server.from("messages").select("id").eq("conversation_id", chat).limit(1).single();
    const admin = await enter(people.admin);
    const hidden = await admin.client.rpc("hide_message", {
      p_message_id: message.data!.id,
      p_reason: "Test",
    });
    expect(hidden.error).toBeNull();
    await expect.poll(() => own.events.map((e) => e.event), { timeout: 8000 }).toContain("message_hidden");
    expect(JSON.stringify(own.events)).not.toContain("question 4");
  });

  test("M-suspended-11 a person already connected hears nothing once suspended", async () => {
    const riya = await enter(people.riya);
    const room = await listen(riya, `conversation:${chat}`);
    const own = await listen(riya, `user:${people.riya.id}`);
    expect([room.joined, own.joined]).toEqual([true, true]);
    const admin = await enter(people.admin);
    const suspended = await admin.client.rpc("set_user_status", {
      p_user_id: people.riya.id,
      p_status: "suspended",
    });
    expect(suspended.error).toBeNull();
    // The teacher may still write (R9.15), and the message is stored.
    expect((await send(await enter(people.anil), "See you on Monday")).error).toBeNull();
    await settle();
    expect([...room.events, ...own.events]).toEqual([]);
  });
});
