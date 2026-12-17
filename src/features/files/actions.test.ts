// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- the fakes only need to look like the clients */
import { beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

import { exifBlock, GPS_POINTER, jpeg, tiff } from "./test-bytes";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), forbidden: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/features/push/server/announce", () => ({ announce: vi.fn() }));

const { requireRole } = await import("@/lib/auth/session");
const { createClient } = await import("@/lib/supabase/server");
const { createAdminClient } = await import("@/lib/supabase/admin");
const { announce } = await import("@/features/push/server/announce");
const actions = await import("./actions");
const { keptPath } = await import("./keep");

const ME = "00000000-0000-4000-8000-0000000000b1";
const GROUP = "00000000-0000-4000-8000-0000000000c1";
const OTHER_GROUP = "00000000-0000-4000-8000-0000000000c2";
const MESSAGE = "00000000-0000-4000-8000-0000000000d1";
const CLIENT = "00000000-0000-4000-8000-0000000000e1";
const OBJECT_ID = "11111111-2222-4333-8444-555555555555";
const PATH = `${GROUP}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.jpg`;

type World = {
  role: "admin" | "teacher" | "student" | "parent";
  /** What the user's client reads, by table; "error" for a failed read. */
  rows: Record<string, any>;
  prepared: { data: any; error: any };
  objects: Record<string, { bytes: Uint8Array<ArrayBuffer>; info?: Record<string, unknown> }>;
  sendError: any;
  countError: any;
  /** The path the secret key reads for openFile; "error" for a failed read. */
  stored: any;
};

let world: World;
let log: { name: string; args: any }[];
const note = (name: string, args?: any) => log.push({ name, args });
const called = (name: string) => log.filter((c) => c.name === name);

function install() {
  const user = {
    rpc: (name: string, args: any) => {
      note(`user.rpc:${name}`, args);
      if (name === "count_file_check") return Promise.resolve({ error: world.countError });
      return { maybeSingle: async () => ({ data: world.prepared.data, error: world.prepared.error }) };
    },
    from: (table: string) => {
      const filters: Record<string, any> = {};
      const builder: any = {
        select: () => builder,
        eq: (column: string, value: unknown) => ((filters[column] = value), builder),
        maybeSingle: async () => {
          note(`user.read:${table}`, filters);
          const row = world.rows[table];
          if (row === "error") return { data: null, error: { message: "boom" } };
          if (table === "groups") return { data: filters.id === GROUP && row ? row : null, error: null };
          return { data: row ?? null, error: null };
        },
      };
      return builder;
    },
  };
  const bucket = (name: string) => ({
    createSignedUploadUrl: async (path: string, options: unknown) => {
      note("admin.signUpload", { bucket: name, path, options });
      return { data: { signedUrl: "https://x.example.com/u", token: "tok", path }, error: null };
    },
    createSignedUrl: async (path: string, seconds: number) => {
      note("admin.signUrl", { bucket: name, path, seconds });
      return { data: { signedUrl: "https://x.example.com/signed" }, error: null };
    },
    move: async (from: string, to: string) => {
      note("admin.move", { bucket: name, from, to });
      if (!world.objects[from] || world.objects[to]) return { data: null, error: { message: "no" } };
      world.objects[to] = world.objects[from];
      delete world.objects[from];
      return { data: { message: "ok" }, error: null };
    },
    info: async (path: string) => {
      const object = world.objects[path];
      if (!object) return { data: null, error: { message: "not found" } };
      return {
        data: { id: OBJECT_ID, size: object.bytes.length, cacheControl: "max-age=0", contentType: "image/jpeg", ...object.info },
        error: null,
      };
    },
    download: (path: string) => ({
      asStream: async () => ({ data: new Blob([world.objects[path].bytes]).stream(), error: null }),
    }),
  });
  const admin = {
    storage: { from: bucket },
    from: (table: string) => {
      const filters: Record<string, any> = {};
      const builder: any = {
        select: (columns: string) => ((filters.columns = columns), builder),
        eq: (column: string, value: unknown) => ((filters[column] = value), builder),
        maybeSingle: async () => {
          note(`admin.read:${table}`, filters);
          if (world.stored === "error") return { data: null, error: { message: "boom" } };
          return { data: world.stored, error: null };
        },
      };
      return builder;
    },
    rpc: (name: string, args: any) => {
      note(`admin.rpc:${name}`, args);
      return {
        maybeSingle: async () => ({
          data: world.sendError ? null : { id: MESSAGE, created_at: "2026-12-16T10:00:00+00:00" },
          error: world.sendError,
        }),
      };
    },
  };
  vi.mocked(createClient).mockResolvedValue(user as any);
  vi.mocked(createAdminClient).mockImplementation(() => {
    note("admin.created");
    return admin as any;
  });
  vi.mocked(requireRole).mockImplementation((async () => ({ id: ME, role: world.role })) as any);
}

beforeEach(() => {
  log = [];
  vi.mocked(announce).mockClear();
  world = {
    role: "student",
    rows: {
      groups: { id: GROUP },
      messages: { id: MESSAGE, attachment_mime: "image/jpeg", hidden_at: null, erased_at: null },
    },
    prepared: { data: { bucket: "chat-attachments", path: PATH }, error: null },
    objects: { [PATH]: { bytes: jpeg() } },
    sendError: null,
    countError: null,
    stored: { attachment_path: `${GROUP}/kept.jpg` },
  };
  install();
});

const request = { groupId: GROUP, mime: "image/jpeg", size: 1000 } as const;
const send = { groupId: GROUP, clientId: CLIENT, path: PATH, body: "" };

// requestUpload ----------------------------------------------------------------------------------------

test("signs exactly the path prepare_upload made, as the user asked, never overwriting", async () => {
  const result = await actions.requestUpload(request);
  expect(result).toEqual({ ok: true, data: { bucket: "chat-attachments", path: PATH, token: "tok" } });
  expect(called("user.rpc:prepare_upload")[0].args).toEqual({ p_group_id: GROUP, p_mime: "image/jpeg", p_size: 1000 });
  expect(called("admin.signUpload")[0].args).toEqual({ bucket: "chat-attachments", path: PATH, options: { upsert: false } });
});

test("a database refusal is its text, and nothing is signed", async () => {
  world.prepared = { data: null, error: { code: "P0001", message: "rate_limited" } };
  const result = await actions.requestUpload(request);
  expect(result).toEqual({ ok: false, message: t("err.rate_limited") });
  expect(called("admin.created")).toHaveLength(0);
});

test("a wrong type or size is refused before the database", async () => {
  expect(await actions.requestUpload({ ...request, mime: "image/gif" as any })).toEqual({ ok: false, message: t("file.err_type") });
  expect(await actions.requestUpload({ ...request, size: 11 * 1024 * 1024 })).toEqual({ ok: false, message: t("file.err_too_large") });
  expect(called("user.rpc:prepare_upload")).toHaveLength(0);
});

test("a path in another bucket is never signed", async () => {
  world.prepared = { data: { bucket: "other", path: PATH }, error: null };
  expect((await actions.requestUpload(request)).ok).toBe(false);
  expect(called("admin.created")).toHaveLength(0);
});

// sendAttachment ---------------------------------------------------------------------------------------

test("moves, checks and sends the file for the session's person, then announces it", async () => {
  const result = await actions.sendAttachment(send);
  expect(result).toEqual({ ok: true, data: { id: MESSAGE, created_at: "2026-12-16T10:00:00+00:00" } });
  expect(called("user.rpc:count_file_check")).toHaveLength(1);
  expect(called("admin.move")[0].args).toEqual({ bucket: "chat-attachments", from: PATH, to: keptPath(PATH) });
  expect(called("admin.rpc:send_attachment")[0].args).toEqual({
    p_user_id: ME,
    p_group_id: GROUP,
    p_client_id: CLIENT,
    p_body: "",
    p_path: keptPath(PATH),
    p_object_id: OBJECT_ID,
    p_mime: "image/jpeg",
    p_size: jpeg().length,
  });
  expect(announce).toHaveBeenCalledWith(MESSAGE);
});

test("a group the person can't read: the secret key is never used", async () => {
  const result = await actions.sendAttachment({ ...send, groupId: OTHER_GROUP });
  expect(result).toEqual({ ok: false, message: t("err.not_available") });
  expect(called("admin.created")).toHaveLength(0);
});

test("a path outside the group's folder: the secret key is never used", async () => {
  const result = await actions.sendAttachment({ ...send, path: `${OTHER_GROUP}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.jpg` });
  expect(result.ok).toBe(false);
  expect(called("admin.created")).toHaveLength(0);
});

test("another message's kept file: never moved, the secret key is never used", async () => {
  const result = await actions.sendAttachment({ ...send, path: keptPath(PATH) });
  expect(result).toEqual({ ok: false, message: t("err.not_available") });
  expect(called("admin.created")).toHaveLength(0);
});

test("a retry with the same upload path finds the file already kept and sends once more", async () => {
  expect((await actions.sendAttachment(send)).ok).toBe(true);
  expect((await actions.sendAttachment(send)).ok).toBe(true);
  expect(called("admin.rpc:send_attachment")[1].args.p_path).toBe(keptPath(PATH));
});

test("a check that fails sends nothing and says why", async () => {
  world.objects[PATH] = { bytes: jpeg({ app1: [exifBlock(tiff({ ifds: [{ entries: [GPS_POINTER] }] }))] }) };
  const result = await actions.sendAttachment(send);
  expect(result).toEqual({ ok: false, message: t("file.err_photo_convert") });
  expect(called("admin.rpc:send_attachment")).toHaveLength(0);
  expect(announce).not.toHaveBeenCalled();
});

test("the check is counted first, and a refused count stops it", async () => {
  world.countError = { code: "P0001", message: "rate_limited" };
  expect(await actions.sendAttachment(send)).toEqual({ ok: false, message: t("err.rate_limited") });
  expect(called("admin.created")).toHaveLength(0);
});

test("a send_attachment refusal is its text, with no push", async () => {
  world.sendError = { code: "P0001", message: "group_archived" };
  expect(await actions.sendAttachment(send)).toEqual({ ok: false, message: t("chat.err.group_archived") });
  expect(announce).not.toHaveBeenCalled();
});

// openFile ---------------------------------------------------------------------------------------------

test("a member gets a 60-second link to a message they can read", async () => {
  expect(await actions.openFile({ messageId: MESSAGE })).toEqual({ ok: true, data: { url: "https://x.example.com/signed" } });
  expect(called("user.read:messages")[0].args).toEqual({ id: MESSAGE });
  expect(called("admin.read:messages")[0].args).toEqual({ columns: "attachment_path", id: MESSAGE });
  expect(called("admin.signUrl")[0].args).toEqual({ bucket: "chat-attachments", path: `${GROUP}/kept.jpg`, seconds: 60 });
});

test("a message the person can't read gives no link", async () => {
  world.rows.messages = null;
  expect(await actions.openFile({ messageId: MESSAGE })).toEqual({ ok: false, message: t("err.not_available") });
  expect(called("admin.created")).toHaveLength(0);
});

test("a hidden message's file: members never, admins yes", async () => {
  world.rows.messages = { id: MESSAGE, attachment_mime: "image/jpeg", hidden_at: "2026-12-16T10:00:00Z", erased_at: null };
  expect((await actions.openFile({ messageId: MESSAGE })).ok).toBe(false);
  expect(called("admin.created")).toHaveLength(0);
  world.role = "admin";
  expect((await actions.openFile({ messageId: MESSAGE })).ok).toBe(true);
});

test("people never read the path: the person's read asks for no path, the secret key reads it after", async () => {
  await actions.openFile({ messageId: MESSAGE });
  const order = log.map((c) => c.name);
  expect(order.indexOf("user.read:messages")).toBeLessThan(order.indexOf("admin.read:messages"));
});

test("a text message, or a path the secret key can't find, gives no link; a failed path read says so", async () => {
  world.rows.messages = { id: MESSAGE, attachment_mime: null, hidden_at: null, erased_at: null };
  expect(await actions.openFile({ messageId: MESSAGE })).toEqual({ ok: false, message: t("err.not_available") });
  expect(called("admin.created")).toHaveLength(0);
  world.rows.messages = { id: MESSAGE, attachment_mime: "application/pdf", hidden_at: null, erased_at: null };
  world.stored = { attachment_path: null };
  expect(await actions.openFile({ messageId: MESSAGE })).toEqual({ ok: false, message: t("err.not_available") });
  world.stored = "error";
  expect(await actions.openFile({ messageId: MESSAGE })).toEqual({ ok: false, message: t("file.open_failed") });
  expect(called("admin.signUrl")).toHaveLength(0);
});

test("an erased message's file: nobody, admins included", async () => {
  world.role = "admin";
  world.rows.messages = { id: MESSAGE, attachment_mime: null, hidden_at: "x", erased_at: "x" };
  expect((await actions.openFile({ messageId: MESSAGE })).ok).toBe(false);
  expect(called("admin.created")).toHaveLength(0);
});
