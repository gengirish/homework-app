// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { sweepFiles } from "./sweep";

function admin(rows: { bucket: string; path: string }[] | null, rpcError: unknown = null, removeError: unknown = null) {
  const remove = vi.fn(async (paths: string[]) =>
    removeError ? { data: null, error: removeError } : { data: paths.map((name) => ({ name })), error: null },
  );
  const from = vi.fn(() => ({ remove }));
  const rpc = vi.fn().mockResolvedValue({ data: rows, error: rpcError });
  return { client: { rpc, storage: { from } } as never, rpc, from, remove };
}

describe("sweepFiles", () => {
  it("deletes what unlinked_files lists, at most 100, and counts it", async () => {
    const a = admin([
      { bucket: "chat-attachments", path: "g1/a.pdf" },
      { bucket: "chat-attachments", path: "g2/b.jpg" },
    ]);
    expect(await sweepFiles(a.client)).toBe(2);
    expect(a.rpc).toHaveBeenCalledWith("unlinked_files", { p_limit: 100 });
    expect(a.from).toHaveBeenCalledWith("chat-attachments");
    expect(a.remove).toHaveBeenCalledWith(["g1/a.pdf", "g2/b.jpg"]);
  });

  it("does nothing when there is nothing to delete", async () => {
    const a = admin([]);
    expect(await sweepFiles(a.client)).toBe(0);
    expect(a.remove).not.toHaveBeenCalled();
  });

  it("logs codes, never paths, when something fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sweepFiles(admin(null, { code: "42501" }).client)).toBe(0);
    expect(await sweepFiles(admin([{ bucket: "chat-attachments", path: "g1/secret.pdf" }], null, { message: "g1/secret.pdf" }).client)).toBe(0);
    expect(error.mock.calls.flat().join(" ")).not.toContain("secret");
    error.mockRestore();
  });
});
