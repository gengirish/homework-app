import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const verifyOtp = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { verifyOtp } }) }));
vi.mock("@/features/auth/components/link-password-form", () => ({
  LinkPasswordForm: ({ type }: { type: string }) => <form data-testid={`form-${type}`} />,
}));

import ConfirmPage, { metadata } from "./page";

const open = async (params: Record<string, string>) =>
  renderToStaticMarkup(await ConfirmPage({ searchParams: Promise.resolve(params) } as never));

describe("/auth/confirm", () => {
  it("shows the form without using up the token", async () => {
    const html = await open({ type: "recovery", token_hash: "abc" });
    expect(html).toContain("form-recovery");
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("shows the invite form for an invite", async () => {
    expect(await open({ type: "invite", token_hash: "abc" })).toContain("form-invite");
  });

  it("shows the problem screen for a malformed link, with a way to ask for a new one", async () => {
    const html = await open({ type: "recovery" });
    expect(html).toContain("This link has stopped working");
    expect(html).toContain("/forgot-password");
    expect(await open({ type: "magiclink", token_hash: "abc" })).toContain("stopped working");
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("tells an invited person to ask the school office", async () => {
    const html = await open({ type: "invite" });
    expect(html).toContain("Ask your school office");
    expect(html).not.toContain("/forgot-password");
  });

  it("keeps the token from leaking through the referrer", () => {
    expect(metadata.referrer).toBe("no-referrer");
  });
});
