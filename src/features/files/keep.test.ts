import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { inFolder, keepUpload, keptPath } from "./keep";

const GROUP = "0b6f3c1e-1111-4222-8333-444455556666";
const NAME = "1f0e2d3c-4b5a-4968-8776-a5b4c3d2e1f0.jpg";

function storage() {
  const move = vi.fn().mockResolvedValue({ error: null });
  return { move, admin: { storage: { from: () => ({ move }) } } as never };
}

describe("inFolder", () => {
  it("takes only an upload name directly inside the folder", () => {
    expect(inFolder(`${GROUP}/${NAME}`, GROUP)).toBe(true);
    expect(inFolder(`other/${NAME}`, GROUP)).toBe(false);
    expect(inFolder(`${GROUP}/x/${NAME}`, GROUP)).toBe(false);
    expect(inFolder(`${GROUP}/../${NAME}`, GROUP)).toBe(false);
    expect(inFolder(`${GROUP}/${NAME}.exe`, GROUP)).toBe(false);
    expect(inFolder(`/${NAME}`, "")).toBe(false);
  });

  it("refuses a kept name: that file is linked to a message and must never be moved", () => {
    expect(inFolder(keptPath(`${GROUP}/${NAME}`), GROUP)).toBe(false);
  });

  it("refuses any uuid version but 4", () => {
    expect(inFolder(`${GROUP}/aaaaaaaa-bbbb-1ccc-8ddd-eeeeeeeeeeee.pdf`, GROUP)).toBe(false);
    expect(inFolder(`${GROUP}/aaaaaaaa-bbbb-4ccc-cddd-eeeeeeeeeeee.pdf`, GROUP)).toBe(false);
  });
});

describe("keepUpload", () => {
  it("moves nothing outside the folder the server chose", async () => {
    const { move, admin } = storage();
    await expect(keepUpload(admin, "chat-files", GROUP, `another-group/${NAME}`)).rejects.toThrow();
    expect(move).not.toHaveBeenCalled();
  });

  it("moves an upload inside the folder to its kept name", async () => {
    const { move, admin } = storage();
    const kept = await keepUpload(admin, "chat-files", GROUP, `${GROUP}/${NAME}`);
    expect(move).toHaveBeenCalledWith(`${GROUP}/${NAME}`, kept);
  });
});
