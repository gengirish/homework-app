import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/copy";

vi.mock("../actions", () => ({ hideMessage: vi.fn(), reviewFlag: vi.fn() }));
vi.mock("@/features/files/actions", () => ({ openFile: vi.fn() }));

const { HideForm } = await import("./hide-form");
const { ReviewButton } = await import("./review-button");

afterEach(cleanup);

describe("HideForm", () => {
  it("asks for a reason from the copy's choices plus Other, and offers no way back", () => {
    render(<HideForm messageId="m1" cancelHref="/admin/moderation" />);
    const select = screen.getByLabelText(t("flags.hide.reason.label"));
    expect((select as HTMLSelectElement).required).toBe(true);
    for (const key of [
      "flags.hide.reason.wrong_info",
      "flags.hide.reason.sent_by_mistake",
      "flags.hide.reason.contact",
      "flags.hide.reason.inappropriate",
      "flags.hide.reason.other",
    ] as const)
      expect(screen.getByRole("option", { name: t(key) })).toBeTruthy();
    expect(screen.getByText(t("flags.hide.body"))).toBeTruthy();
    expect(screen.getByRole("button", { name: t("flags.hide.confirm") })).toBeTruthy();
    expect(screen.queryByText(/restore|un-?hide|undo/i)).toBeNull();
  });

  it("asks for words, up to 500 characters, only when Other is chosen", () => {
    render(<HideForm messageId="m1" cancelHref="/admin/moderation" />);
    expect(screen.queryByLabelText(t("flags.hide.reason.other_label"))).toBeNull();
    fireEvent.change(screen.getByLabelText(t("flags.hide.reason.label")), { target: { value: "other" } });
    const words = screen.getByLabelText(t("flags.hide.reason.other_label")) as HTMLTextAreaElement;
    expect(words.required).toBe(true);
    expect(words.maxLength).toBe(500);
  });
});

describe("ReviewButton", () => {
  it("is a button that clears the flag", () => {
    render(<ReviewButton messageId="m1" />);
    expect(screen.getByRole("button", { name: t("flags.detail.mark_ok") })).toBeTruthy();
  });
});
