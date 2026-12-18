// Load test at the planned scale (R14.12, M17). Local Supabase only: it makes its own sign-in tokens from the
// local signing secret and writes data that only `pnpm db:reset` removes. It never contacts a push service.
//
//   pnpm db:reset && pnpm load                 the whole run, about 5 minutes
//   pnpm load -- --minutes 1 --rate 4          a shorter chat phase with 4 messages a second
//
// It measures the database, the API gateway and Realtime, which every user shares. It does not measure the
// Next.js server, which runs on Vercel and scales separately, or a phone on 4G (R14.8).
import { execFileSync, execSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { createClient } from "@supabase/supabase-js";

const { values: args } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== "--"),
  options: {
    minutes: { type: "string", default: "3" },
    rate: { type: "string", default: "1" }, // messages a second across all groups
    live: { type: "string", default: "120" }, // people with a chat open; the local Realtime stops at 200
    polling: { type: "string", default: "300" }, // more people with the app open on their groups list
    rush: { type: "string", default: "60" }, // seconds in which all 940 people open the app
  },
});
const option = Object.fromEntries(Object.entries(args).map(([k, v]) => [k, Number(v)]));
if (Object.values(option).some((n) => !Number.isFinite(n) || n <= 0)) throw new Error("Options take positive numbers");

const container = "supabase_db_homework-app";
const status = execSync("supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const setting = (name) => {
  const found = status.match(new RegExp(`^${name}="?([^"\\r\\n]+)`, "m"));
  if (!found) throw new Error(`supabase status didn't give ${name}. Is the local Supabase running?`);
  return found[1];
};
const url = setting("API_URL");
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("The load test only runs on a local Supabase");
const publishable = setting("PUBLISHABLE_KEY");
const secret = setting("SECRET_KEY");
const jwtSecret = setting("JWT_SECRET");

const psql = (sql, ...flags) =>
  execFileSync("docker", ["exec", "-i", container, "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", ...flags], {
    input: sql,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "inherit"],
  });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const lid = (kind, n) => `00000000-0000-4000-9000-${String(kind * 10000 + n).padStart(12, "0")}`;

// People and tokens ------------------------------------------------------------------------------

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
function token(userId, sessionSeq) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: userId, role: "authenticated", aud: "authenticated", iat: now, exp: now + 3600,
    session_id: lid(7, sessionSeq), aal: "aal1", amr: [{ method: "password", timestamp: now }],
  })}`;
  return `${body}.${createHmac("sha256", jwtSecret).update(body).digest("base64url")}`;
}

// Measuring --------------------------------------------------------------------------------------

const samples = new Map();
const failures = new Map();
function record(name, ms, error) {
  if (!samples.has(name)) samples.set(name, []);
  samples.get(name).push(ms);
  if (error) {
    const key = `${name}: ${error}`;
    failures.set(key, (failures.get(key) ?? 0) + 1);
  }
}

// The local gateway has 512 connections, and each live channel or request takes two. More than this at once and it
// drops requests, which says nothing about the app. Time spent in this queue is reported on its own line: when it
// grows, the machine is full, and the numbers for that phase measure the machine.
const MAX_IN_FLIGHT = 40;
let inFlight = 0;
const queue = [];
async function slot(phase) {
  const asked = performance.now();
  if (inFlight >= MAX_IN_FLIGHT) await new Promise((resolve) => queue.push(resolve));
  else inFlight += 1;
  record(`${phase} (queue on this machine)`, performance.now() - asked, null);
}
function release() {
  const next = queue.shift();
  if (next) next();
  else inFlight -= 1;
}

async function timed(name, path, { as, body, method = "POST" } = {}) {
  await slot(name.split(" ")[0]);
  const started = performance.now();
  try {
    const response = await fetch(`${url}${path}`, {
      method,
      headers: {
        apikey: as ? publishable : secret,
        ...(as ? { authorization: `Bearer ${as}` } : {}),
        "content-type": "application/json",
      },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(30_000),
    });
    const text = await response.text();
    record(name, performance.now() - started, response.ok ? null : `${response.status} ${text.slice(0, 120)}`);
    return response.ok && text ? JSON.parse(text) : null;
  } catch (error) {
    record(name, performance.now() - started, error?.cause?.code ?? error?.name ?? "failed");
    return null;
  } finally {
    release();
  }
}
const rpc = (phase, fn, as, body) => timed(`${phase} ${fn}`, `/rest/v1/rpc/${fn}`, { as, body });

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];

// What the app does ------------------------------------------------------------------------------

/** One page on the server: ask Auth for the person, read the account, then the page's own reads. */
async function account(phase, me) {
  await timed(`${phase} auth user`, "/auth/v1/user", { as: me.token, method: "GET" });
  await rpc(phase, "my_account", me.token);
}
async function openList(phase, me) {
  await account(phase, me);
  return rpc(phase, "my_groups", me.token);
}
async function openGroup(phase, me, groupId) {
  await account(phase, me);
  const [, messages] = await Promise.all([
    rpc(phase, "my_groups", me.token),
    rpc(phase, "group_messages", me.token, { p_group_id: groupId, p_limit: 30 }),
  ]);
  const last = messages?.at(-1);
  if (last) await rpc(phase, "mark_read", me.token, { p_group_id: groupId, p_message_id: last.id });
  return last?.created_at ?? null;
}
/** The send action, then what announce() does, with the push service left out. */
async function send(phase, me, groupId) {
  await account(phase, me);
  await slot(phase); // so the clock starts when the request does, not while it waits for this machine
  release();
  const at = performance.now();
  const sent = await rpc(phase, "send_message", me.token, {
    p_group_id: groupId, p_client_id: randomUUID(), p_body: "A load test message about Thursday's worksheet.",
  });
  const id = sent?.[0]?.id;
  if (!id) return null;
  sentAt.set(id, at);
  void (async () => {
    for (;;) {
      const claimed = await rpc(phase, "claim_push", null, { p_message_id: id, p_limit: 20 });
      if (!claimed?.length) return;
      await Promise.all(
        claimed.map((row) =>
          rpc(phase, "record_push_result", null, {
            p_outbox_id: row.outbox_id, p_outcome: "sent", p_error: null, p_dead_subscription_ids: [],
            p_sent_subscription_ids: row.subscriptions.map((s) => s.id),
          }),
        ),
      );
      if (claimed.length < 20) return;
    }
  })();
  return id;
}

const sentAt = new Map();
let expected = 0;
let heard = 0;

/** A phone with a chat open: the live channel is a hint, then it reads the new messages and marks them read. */
async function openLive(me, groupId) {
  const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  await client.realtime.setAuth(me.token);
  let newest = await openGroup("join", me, groupId);
  // One read at a time: events that arrive during a read are folded into one more, as chat-view.tsx does.
  let running = false;
  let again = false;
  async function sync() {
    if (running) {
      again = true;
      return;
    }
    running = true;
    do {
      again = false;
      const rows = await rpc("chat", "group_messages", me.token, { p_group_id: groupId, p_after: newest, p_limit: 100 });
      const last = rows?.at(-1);
      if (!last) continue;
      newest = last.created_at;
      await rpc("chat", "mark_read", me.token, { p_group_id: groupId, p_message_id: last.id });
    } while (again);
    running = false;
  }
  const started = performance.now();
  const joined = await new Promise((resolve) => {
    client
      .channel(`group:${groupId}`, { config: { private: true } })
      .on("broadcast", { event: "message_created" }, ({ payload }) => {
        const at = sentAt.get(payload.message_id);
        if (at === undefined) waiting.push({ id: payload.message_id, at: performance.now() });
        else record("chat live delivery", performance.now() - at, null);
        heard += 1;
        void sync();
      })
      .subscribe((state) => resolve(state));
    setTimeout(() => resolve("TIMED_OUT"), 15_000);
  });
  record("join live channel", performance.now() - started, joined === "SUBSCRIBED" ? null : joined);
  return { client, me, groupId, ok: joined === "SUBSCRIBED" };
}
/** Events that beat the reply to the sender. Their time is worked out at the end. */
const waiting = [];

// Run --------------------------------------------------------------------------------------------

const loaded = psql(`select count(*) from public.profiles where id = '${lid(1, 1)}'`, "-At").trim();
if (loaded === "0") {
  console.log("Loading the test data (about a minute) ...");
  console.log(psql(readFileSync(new URL("./fixture.sql", import.meta.url), "utf8"), "-q"));
} else {
  console.log("Test data already loaded; using it again. For a clean run: pnpm db:reset\n");
}

const members = new Map();
for (const line of psql(
  `select person_id || ' ' || string_agg(group_id::text, ',' order by group_id) from public.group_members
   where removed_at is null and person_id::text like '00000000-0000-4000-9000-%' group by person_id`,
  "-At",
).trim().split(/\r?\n/)) {
  const [person, groups] = line.split(" ");
  members.set(person, groups.split(","));
}
const sessions = psql(`select user_id || ' ' || right(id::text, 4) from auth.sessions where id::text like '00000000-0000-4000-9000-%'`, "-At");
const people = sessions.trim().split(/\r?\n/).map((line) => {
  const [id, seq] = line.split(" ");
  return { id, token: token(id, Number(seq)), groups: members.get(id) ?? [] };
});
const lead = people.find((p) => p.groups.length === 0);
const everyone = people.filter((p) => p.groups.length > 0);
console.log(`${everyone.length} people with groups, ${new Set([...members.values()].flat()).size} groups`);
psql("select pg_stat_statements_reset()", "-q", "-At");

// 1. Admin screens, one at a time. People are read in pages, as the app does (src/lib/supabase/read-all.ts).
const inDatabase = Number(psql("select count(*) from public.profiles", "-At").trim());
let peopleReturned = 0;
for (let i = 0; i < 5; i += 1) {
  peopleReturned = 0;
  for (let from = 0, got = 1000; got === 1000; from += 1000) {
    const page = await timed("admin admin_people", `/rest/v1/rpc/admin_people?order=full_name,person_id&offset=${from}&limit=1000`, { as: lead.token });
    got = page?.length ?? 0;
    peopleReturned += got;
  }
  await timed("admin groups list", "/rest/v1/groups?select=id,name,last_message_at&archived_at=is.null&order=last_message_at.desc&limit=50", { as: lead.token, method: "GET" });
  await timed("admin flag queue", "/rest/v1/message_flags?select=message_id,reasons&reviewed_at=is.null&order=created_at&limit=50", { as: lead.token, method: "GET" });
  await rpc("admin", "admin_group_history", lead.token, { p_group_id: lid(5, 1), p_limit: 51 });
  await rpc("admin", "push_health", lead.token, { p_days: 30, p_tz: "Asia/Dubai" });
}
await rpc("admin", "export_group_json", lead.token, {
  p_group_id: lid(5, 1), p_from: new Date(Date.now() - 91 * 86_400_000).toISOString(), p_to: new Date().toISOString(), p_format: "csv",
});

// 2. The same calls as below with nobody else there: what the code costs, apart from how busy the machine is.
for (const me of everyone.slice(0, 20)) {
  await openList("alone", me);
  await openGroup("alone", me, me.groups[0]);
}

// 3. Rush: everyone opens the app, then their most recent group, inside one window.
console.log(`Rush: ${everyone.length} people open the app in ${option.rush} s ...`);
await Promise.all(
  everyone.map(async (me, i) => {
    await sleep((i / everyone.length) * option.rush * 1000);
    const groups = await openList("rush", me);
    if (groups?.[0]) await openGroup("rush", me, groups[0].group_id);
  }),
);

// 4. Chat: people with a chat open hear new messages live; others have the list open and read it every minute.
// One whole class has its chat open at the same time; the others each have one of their own groups open.
const busy = lid(5, 1);
const inBusy = everyone.filter((me) => me.groups.includes(busy));
const liveSeats = [
  ...inBusy.map((me) => ({ me, groupId: busy })),
  ...everyone.filter((me) => !inBusy.includes(me)).map((me, i) => ({ me, groupId: me.groups[i % me.groups.length] })),
];
const seats = liveSeats.slice(0, option.live);
console.log(`Chat: ${seats.length} chats open, ${option.polling} more on their list, ${option.rate} messages a second for ${option.minutes} min ...`);
const phones = [];
for (let i = 0; i < seats.length; i += 20) {
  phones.push(...(await Promise.all(seats.slice(i, i + 20).map((s) => openLive(s.me, s.groupId)))));
  await sleep(400);
}
const live = phones.filter((p) => p.ok);
const listening = new Map();
for (const p of live) listening.set(p.groupId, (listening.get(p.groupId) ?? 0) + 1);

const end = Date.now() + option.minutes * 60_000;
const pollers = everyone.filter((me) => !seats.some((s) => s.me === me)).slice(0, option.polling);
const polling = [...pollers.map((me) => ({ me, groupId: null })), ...live].map(async ({ me, groupId }, i, all) => {
  await sleep((i / all.length) * 60_000);
  while (Date.now() < end) {
    await rpc("chat", "my_groups", me.token);
    if (groupId) await rpc("chat", "group_messages", me.token, { p_group_id: groupId, p_limit: 100 });
    await sleep(60_000);
  }
});
const sending = [];
for (let i = 0; Date.now() < end - 5_000; i += 1) {
  // One message in five goes to the busy class. The rest come from anyone, in any of their groups.
  const me = (i % 5 === 0 ? inBusy : everyone)[(i * 37) % (i % 5 === 0 ? inBusy : everyone).length];
  const sender = { me, groupId: i % 5 === 0 ? busy : me.groups[i % me.groups.length] };
  sending.push(
    send("chat", sender.me, sender.groupId).then((id) => {
      if (id) expected += listening.get(sender.groupId) ?? 0;
    }),
  );
  await sleep(1000 / option.rate);
}
await Promise.all([...polling, ...sending]);
await sleep(5_000);
for (const event of waiting) if (sentAt.has(event.id)) record("chat live delivery", event.at - sentAt.get(event.id), null);
await Promise.all(phones.map((p) => p.client.realtime.disconnect()));

// Report -----------------------------------------------------------------------------------------

// Targets in ms at the 95th percentile. R4.4 sets 2 seconds for live messages and R10.8 sets 30 for an export; the
// others are our share of the 2.5 s a first page may take on a phone (R14.8), with more room for admin screens.
const target = (name) =>
  name === "chat live delivery" ? 2000 : name.endsWith("export_group_json") ? 30_000 : name === "join live channel" ? 2000 : name.startsWith("admin ") ? 2000 : 500;
let passed = true;
const rows = [...samples].map(([name, list]) => {
  const sorted = [...list].sort((a, b) => a - b);
  const p95 = percentile(sorted, 95);
  const ok = name.includes("(queue") || p95 <= target(name);
  passed &&= ok;
  return {
    call: name, count: sorted.length, "p50 ms": Math.round(percentile(sorted, 50)), "p95 ms": Math.round(p95),
    "max ms": Math.round(sorted.at(-1)), "target ms": name.includes("(queue") ? "-" : target(name), ok: ok ? "yes" : "NO",
  };
});
console.table(rows);
console.log(`Live events heard: ${heard} of ${expected} expected`);
console.log(`People list: ${peopleReturned} of ${inDatabase} people returned`);
if (peopleReturned < inDatabase) passed = false;
if (heard < expected) passed = false;
if (failures.size > 0) {
  passed = false;
  console.log("Failures:");
  for (const [what, count] of failures) console.log(`  ${count} x ${what}`);
}
console.log("\nMost database time:");
console.log(
  psql(`select calls, round(mean_exec_time::numeric, 1) as mean_ms, round(max_exec_time::numeric, 1) as max_ms,
      round(total_exec_time::numeric / 1000, 1) as total_s, left(regexp_replace(query, '\\s+', ' ', 'g'), 90) as query
    from pg_stat_statements order by total_exec_time desc limit 10`),
);
console.log(passed ? "PASSED" : "FAILED: see the rows marked NO, the failures and the counts above");
process.exit(passed ? 0 : 1);
