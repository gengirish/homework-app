import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

const readEnv = vi.fn();
const readDeviceState = vi.fn();
const turnOnNotifications = vi.fn();
const forgetThisDevice = vi.fn();
vi.mock("../browser", () => ({
  readEnv: () => readEnv(),
  readDeviceState: (e: unknown) => readDeviceState(e),
  turnOnNotifications: () => turnOnNotifications(),
  forgetThisDevice: () => forgetThisDevice(),
}));

const { NotificationsPanel } = await import("./notifications-panel");

function setup(state: string, platform = "android", standalone = false) {
  readEnv.mockReturnValue({ platform, standalone });
  readDeviceState.mockResolvedValue(state);
  return render(<NotificationsPanel homeHref="/chat" />);
}
const allowButton = () => screen.findByRole("button", { name: new RegExp(t("notify.allow")) });

beforeEach(() => {
  vi.clearAllMocks();
  forgetThisDevice.mockResolvedValue(undefined);
});
afterEach(cleanup);

test("shows a loading state while it reads the device, and asks for nothing", async () => {
  readEnv.mockReturnValue({ platform: "android", standalone: false });
  readDeviceState.mockReturnValue(new Promise(() => {}));
  render(<NotificationsPanel homeHref="/chat" />);
  expect(screen.getByRole("status")).toBeTruthy();
  expect(turnOnNotifications).not.toHaveBeenCalled();
});

test("off on Android: shows the install steps and the allow button, and does not ask until tapped", async () => {
  setup("off");
  await allowButton();
  expect(screen.getByText(t("install.android.step2"))).toBeTruthy();
  expect(screen.getByRole("link", { name: t("notify.later") }).getAttribute("href")).toBe("/chat");
  expect(turnOnNotifications).not.toHaveBeenCalled();
});

test("off on the installed app: no install steps, says it is already installed", async () => {
  setup("off", "android", true);
  await allowButton();
  expect(screen.queryByText(t("install.android.step2"))).toBeNull();
  expect(screen.getByText(t("install.already_title"))).toBeTruthy();
});

test("tapping allow asks once and shows that notifications are on", async () => {
  turnOnNotifications.mockResolvedValue("on");
  setup("off");
  fireEvent.click(await allowButton());
  expect(turnOnNotifications).toHaveBeenCalledTimes(1);
  expect(await screen.findByText(t("notify.success_title"))).toBeTruthy();
});

test("while the phone asks, the button is off and says so", async () => {
  turnOnNotifications.mockReturnValue(new Promise(() => {}));
  setup("off");
  fireEvent.click(await allowButton());
  expect(await screen.findByText(t("notify.waiting"))).toBeTruthy();
  expect((screen.getByRole("button", { name: new RegExp(t("notify.allow")) }) as HTMLButtonElement).disabled).toBe(true);
});

test("a refusal leads to the blocked help for this phone", async () => {
  turnOnNotifications.mockResolvedValue("blocked");
  setup("off");
  fireEvent.click(await allowButton());
  expect(await screen.findByText(t("notify.blocked.title"))).toBeTruthy();
  expect(screen.getByText(t("notify.blocked.android_step1"))).toBeTruthy();
  expect(screen.queryByText(t("notify.blocked.iphone_step1"))).toBeNull();
});

test("closing the question without choosing leaves the button to try again", async () => {
  turnOnNotifications.mockResolvedValue("dismissed");
  setup("off");
  fireEvent.click(await allowButton());
  expect(await allowButton()).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("blocked on iPhone shows the iPhone steps, and 'I have changed it' reads the state again", async () => {
  setup("blocked", "ios", true);
  expect(await screen.findByText(t("notify.blocked.iphone_step1"))).toBeTruthy();
  expect(screen.queryByText(t("notify.blocked.android_step1"))).toBeNull();
  readDeviceState.mockResolvedValue("on");
  fireEvent.click(screen.getByRole("button", { name: t("notify.blocked.recheck") }));
  expect(await screen.findByText(t("notify.success_title"))).toBeTruthy();
});

test("a failed subscribe says so and offers a retry that asks again", async () => {
  turnOnNotifications.mockResolvedValueOnce("failed").mockResolvedValueOnce("on");
  setup("off");
  fireEvent.click(await allowButton());
  expect((await screen.findByRole("alert")).textContent).toContain(t("notify.err_subscribe_failed"));
  fireEvent.click(screen.getByRole("button", { name: new RegExp(t("common.retry")) }));
  await waitFor(() => expect(screen.getByText(t("notify.success_title"))).toBeTruthy());
  expect(turnOnNotifications).toHaveBeenCalledTimes(2);
});

test("offline says to check the connection", async () => {
  turnOnNotifications.mockResolvedValue("offline");
  setup("off");
  fireEvent.click(await allowButton());
  expect((await screen.findByRole("alert")).textContent).toContain(t("notify.err_offline"));
});

test("already on: says so and can turn off this phone, which forgets the device", async () => {
  setup("on");
  expect(await screen.findByText(t("notify.success_title"))).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: t("notify.turn_off") }));
  expect(await allowButton()).toBeTruthy();
  expect(forgetThisDevice).toHaveBeenCalledTimes(1);
});

test("iPhone in Safari: home-screen steps and no allow button", async () => {
  setup("needs_home", "ios");
  expect(await screen.findByText(t("install.iphone.notifications_need_home"))).toBeTruthy();
  expect(screen.getByText(t("install.iphone.step2"))).toBeTruthy();
  expect(screen.queryByRole("button", { name: new RegExp(t("notify.allow")) })).toBeNull();
});

test("an old iPhone is told it cannot get notifications, without a button", async () => {
  setup("ios_old", "ios", true);
  expect(await screen.findByText(t("install.iphone.too_old"))).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

test.each(["unsupported", "unavailable"])("%s browser or build: says so, no button, still a way on", async (state) => {
  setup(state, "desktop");
  expect(await screen.findByText(t("notify.err_unsupported"))).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByRole("link", { name: t("notify.later") })).toBeTruthy();
});
