import { expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

import { planPick, uploadInOrder, type Item } from "./add-files";

const pick = (...names: string[]) => names.map((n) => new File(["x"], n));

test("files go up one at a time, in the order they were chosen", async () => {
  const { items } = planPick(pick("a.jpg", "b.jpg", "c.jpg"), 0, 5, 0);
  const events: string[] = [];
  await uploadInOrder(
    items,
    async (file) => {
      events.push(`start ${file.name}`);
      await Promise.resolve();
      events.push(`end ${file.name}`);
      return { ok: true };
    },
    () => {},
  );
  expect(events).toEqual(["start a.jpg", "end a.jpg", "start b.jpg", "end b.jpg", "start c.jpg", "end c.jpg"]);
});

test("one failure in three keeps the other two and says which and why", async () => {
  const { items } = planPick(pick("a.jpg", "b.jpg", "c.jpg"), 0, 5, 0);
  let state: Item[] = items;
  const upload = vi.fn(async (file: File) =>
    file.name === "b.jpg" ? { ok: false as const, message: "This file is too large." } : { ok: true as const },
  );
  await uploadInOrder(items, upload, (key, patch) => {
    state = patch === null ? state.filter((i) => i.key !== key) : state.map((i) => (i.key === key ? { ...i, ...patch } : i));
  });
  expect(upload).toHaveBeenCalledTimes(3);
  expect(state).toHaveLength(1);
  expect(state[0]).toMatchObject({ name: "b.jpg", status: "failed", message: "This file is too large." });
});

test("an upload that throws is a failure for that file, and the rest carry on", async () => {
  const { items } = planPick(pick("a.jpg", "b.jpg"), 0, 5, 0);
  const seen: string[] = [];
  const changes: Array<[number, unknown]> = [];
  await uploadInOrder(
    items,
    async (file) => {
      seen.push(file.name);
      if (file.name === "a.jpg") throw new Error("offline");
      return { ok: true };
    },
    (key, patch) => changes.push([key, patch]),
  );
  expect(seen).toEqual(["a.jpg", "b.jpg"]);
  expect(changes).toContainEqual([0, { status: "failed", message: t("student.homework.upload_interrupted") }]);
});

test("progress counts from one", async () => {
  const { items } = planPick(pick("a.jpg", "b.jpg"), 0, 5, 0);
  const progress: Array<[number, number]> = [];
  await uploadInOrder(items, async () => ({ ok: true }), () => {}, (d, n) => progress.push([d, n]));
  expect(progress).toEqual([
    [1, 2],
    [2, 2],
  ]);
});

test("files beyond the limit are refused before uploading, the rest are kept", () => {
  const { items, refused } = planPick(pick("a.jpg", "b.jpg", "c.jpg"), 3, 4, 10);
  expect(items.map((i) => i.name)).toEqual(["a.jpg"]);
  expect(refused.map((i) => i.name)).toEqual(["b.jpg", "c.jpg"]);
  expect(refused[0]).toMatchObject({
    status: "failed",
    refused: true,
    message: t("student.homework.error_too_many_files", { max_count: 4 }),
  });
});
