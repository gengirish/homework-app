// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/copy";

import { InstallPrompt } from "./install-prompt";
import { resetForTests } from "./install-store";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1";

function setup(opts: { ua?: string; standalone?: boolean; stored?: boolean; storageBlocked?: boolean } = {}) {
  vi.stubGlobal("navigator", { userAgent: opts.ua ?? "Mozilla/5.0 Chrome/124.0", platform: "Win32", maxTouchPoints: 0 });
  window.matchMedia = ((q: string) => ({ matches: Boolean(opts.standalone) && q.includes("standalone") })) as typeof window.matchMedia;
  const store: Record<string, string> = opts.stored ? { "homework-app:install-dismissed": "1" } : {};
  vi.spyOn(Storage.prototype, "getItem").mockImplementation((k) => {
    if (opts.storageBlocked) throw new Error("blocked");
    return store[k] ?? null;
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation((k, v) => {
    if (opts.storageBlocked) throw new Error("blocked");
    store[k] = v;
  });
}

function mount() {
  render(<InstallPrompt intro={t("student.dashboard.install_prompt")} />);
}

beforeEach(() => {
  resetForTests();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("InstallPrompt", () => {
  it("shows the iPhone steps and the shared phone note", async () => {
    setup({ ua: IPHONE });
    mount();
    expect(screen.getByRole("heading", { name: t("common.install_ios_title") })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText(t("common.install_shared_phone"))).toBeTruthy();
  });

  it("falls back to the manual text when there is no install event", async () => {
    setup();
    mount();
    expect(screen.getByText(t("common.install_android"))).toBeTruthy();
  });

  it("shows an install button after beforeinstallprompt, and uses the event once", async () => {
    setup();
    mount();
    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    act(() => {
      window.dispatchEvent(event);
    });
    const button = await screen.findByRole("button", { name: t("common.install_button") });
    fireEvent.click(button);
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(t("common.install_done"))).toBeTruthy();
  });

  it("is hidden when the app already runs standalone", async () => {
    setup({ standalone: true });
    mount();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("is hidden when it was dismissed before", async () => {
    setup({ stored: true });
    mount();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("hides when dismissed, even if storage is blocked", async () => {
    setup({ storageBlocked: true });
    mount();
    fireEvent.click(screen.getByRole("button", { name: t("common.install_dismiss") }));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("hides after appinstalled", async () => {
    setup();
    mount();
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(await screen.findByText(t("common.install_done"))).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
