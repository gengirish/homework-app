import { describe, expect, test } from "vitest";

import { anonymous, groups, people, server, signIn } from "./helpers";

const bucket = "chat-attachments";
const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: "image/png" });

describe("MA-26 nobody reaches the bucket chat-attachments directly", () => {
  const actors = [
    { label: "lead", who: people.lead },
    { label: "coordinator", who: people.coordinator },
    { label: "teacher", who: people.teacher },
    { label: "student", who: people.student },
    { label: "parent", who: people.parent },
    { label: "removed student", who: people.removedStudent },
    { label: "student of another group", who: people.otherStudent },
  ];

  for (const { label, who } of actors) {
    test(`${label}: list, download, sign, upload and remove are refused`, async () => {
      const { client } = await signIn(who);
      const store = client.storage.from(bucket);
      const known = `${groups.physics}/${crypto.randomUUID()}.png`;

      const listed = await store.list(groups.physics);
      expect(listed.error !== null || (listed.data ?? []).length === 0).toBe(true);
      const root = await store.list("");
      expect(root.error !== null || (root.data ?? []).length === 0).toBe(true);

      expect((await store.download(known)).error).not.toBeNull();
      expect((await store.createSignedUrl(known, 60 * 60 * 24 * 365)).error).not.toBeNull();
      expect((await store.createSignedUrls([known], 60)).data?.every((d) => d.error || !d.signedUrl) ?? true).toBe(true);
      expect((await store.upload(known, png, { contentType: "image/png" })).error).not.toBeNull();
      expect((await store.createSignedUploadUrl(known)).error).not.toBeNull();
      const removed = await store.remove([known]);
      expect(removed.error !== null || (removed.data ?? []).length === 0).toBe(true);
      expect((await store.move(known, `${groups.physics}/${crypto.randomUUID()}.png`)).error).not.toBeNull();
      expect((await store.copy(known, `${groups.physics}/${crypto.randomUUID()}.png`)).error).not.toBeNull();
    });
  }

  test("a signed-out client is refused too", async () => {
    const store = anonymous().storage.from(bucket);
    const known = `${groups.physics}/${crypto.randomUUID()}.png`;
    const listed = await store.list(groups.physics);
    expect(listed.error !== null || (listed.data ?? []).length === 0).toBe(true);
    expect((await store.download(known)).error).not.toBeNull();
    expect((await store.upload(known, png, { contentType: "image/png" })).error).not.toBeNull();
  });

  test("G-files-01 the bucket is private and the public URL form does not serve a file", async () => {
    const found = await server.storage.getBucket(bucket);
    expect(found.error).toBeNull();
    expect(found.data?.public).toBe(false);
    expect(found.data?.file_size_limit).toBe(10485760);
    expect([...(found.data?.allowed_mime_types ?? [])].sort()).toEqual(["application/pdf", "image/jpeg", "image/png"]);
    const publicUrl = server.storage.from(bucket).getPublicUrl(`${groups.physics}/${crypto.randomUUID()}.png`).data.publicUrl;
    expect((await fetch(publicUrl)).ok).toBe(false);
  });

  test("MA-29 the bucket refuses a type and a size it does not allow, even for the server", async () => {
    const store = server.storage.from(bucket);
    const exe = await store.upload(`${groups.physics}/${crypto.randomUUID()}.exe`, new Blob(["MZ"], { type: "application/x-msdownload" }), { contentType: "application/x-msdownload" });
    expect(exe.error).not.toBeNull();
    const heic = await store.upload(`${groups.physics}/${crypto.randomUUID()}.heic`, new Blob(["x"], { type: "image/heic" }), { contentType: "image/heic" });
    expect(heic.error).not.toBeNull();
    const big = await store.upload(`${groups.physics}/${crypto.randomUUID()}.pdf`, new Blob([new Uint8Array(10 * 1024 * 1024 + 1)], { type: "application/pdf" }), { contentType: "application/pdf" });
    expect(big.error).not.toBeNull();
  });
});
