"use client";

import { useEffect, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Alert, Loading } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import type { DevicePlatform } from "@/features/pwa/platform";
import type { TestPushOutcome } from "@/lib/contracts/push";
import { t, type MessageKey } from "@/lib/copy";

import { sendTestPush } from "../actions";
import { currentEndpoint, forgetThisDevice, readDeviceState, readEnv, turnOnNotifications, type DeviceState } from "../browser";

type View = "checking" | DeviceState | "asking" | "failed" | "offline";

function Steps({ title, keys }: { title: string; keys: MessageKey[] }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <ol className="steps">
        {keys.map((key) => (
          <li key={key}>
            <div>{t(key)}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const androidInstall: MessageKey[] = [
  "install.android.step1",
  "install.android.step2",
  "install.android.step3",
  "install.android.step4",
];
const iphoneInstall: MessageKey[] = [
  "install.iphone.step1",
  "install.iphone.step2",
  "install.iphone.step3",
  "install.iphone.step4",
  "install.iphone.step5",
];

/**
 * The install and allow screen (wireframe 02). It only reads the device on load. The permission question
 * is asked from the tap on "Allow notifications", never before (R11.1). iPhone in Safari gets the
 * home-screen steps and no button (R11.11). Every refusal explains how to carry on (R11.12).
 */
function TestButton() {
  const [state, setState] = useState<{ kind: "idle" | "sending" } | { kind: "done"; text: string; hint?: boolean; bad: boolean }>({
    kind: "idle",
  });

  const outcomeText: Record<TestPushOutcome, MessageKey> = {
    sent: "notify.test_sent",
    no_device: "notify.test_no_device",
    rate_limited: "notify.test_too_many",
    no_answer: "notify.test_no_answer",
    not_configured: "notify.test_not_configured",
    failed: "err.generic",
  };

  async function send() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setState({ kind: "done", text: t("err.offline"), bad: true });
      return;
    }
    setState({ kind: "sending" });
    try {
      const endpoint = await currentEndpoint();
      if (!endpoint) {
        setState({ kind: "done", text: t("notify.test_no_device"), bad: true });
        return;
      }
      const result = await sendTestPush({ endpoint });
      if (!result.ok) {
        setState({ kind: "done", text: t("err.generic"), bad: true });
        return;
      }
      const outcome = result.data.outcome;
      setState({ kind: "done", text: t(outcomeText[outcome]), hint: outcome === "sent", bad: outcome !== "sent" });
    } catch {
      setState({ kind: "done", text: t("err.generic"), bad: true });
    }
  }

  const sending = state.kind === "sending";
  return (
    <>
      <div className="actions">
        <Button variant="secondary" onClick={send} disabled={sending}>
          {t("notify.test_button")}
        </Button>
      </div>
      <div role="status" aria-live="polite">
        {sending && <p>{t("notify.test_sending")}</p>}
        {state.kind === "done" && (
          <Alert tone={state.bad ? "bad" : "ok"}>
            <p>{state.text}</p>
            {state.hint && <p className="muted">{t("notify.test_not_received")}</p>}
          </Alert>
        )}
      </div>
    </>
  );
}

/** `canTest`: false for admins, who get no pushes, test ones included (R11.17, MC14). */
export function NotificationsPanel({
  homeHref,
  first = false,
  canTest = true,
}: {
  homeHref: string;
  first?: boolean;
  canTest?: boolean;
}) {
  return (
    <>
      <PanelBody homeHref={homeHref} canTest={canTest} />
      {first && (
        <div className="actions">
          <ButtonLink href={homeHref}>{t("notify.first_continue")}</ButtonLink>
          <p className="muted">{t("install.skip_note")}</p>
        </div>
      )}
    </>
  );
}

function PanelBody({ homeHref, canTest }: { homeHref: string; canTest: boolean }) {
  const [view, setView] = useState<View>("checking");
  const [platform, setPlatform] = useState<DevicePlatform>("other");
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const env = readEnv();
    void readDeviceState(env).then((state) => {
      if (cancelled) return;
      setPlatform(env.platform);
      setStandalone(env.standalone);
      setView(state);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function allow() {
    setView("asking");
    const result = await turnOnNotifications();
    // The person closed the question without choosing: nothing changed, so they can tap again.
    setView(result === "dismissed" ? "off" : result);
  }

  async function turnOff() {
    setView("asking");
    await forgetThisDevice();
    setView("off");
  }

  async function recheck() {
    setView("checking");
    setView(await readDeviceState());
  }

  const later = (
    <ButtonLink variant="secondary" href={homeHref}>
      {t("notify.later")}
    </ButtonLink>
  );

  if (view === "checking") return <Loading />;

  const installSteps =
    !standalone && platform === "android" ? (
      <>
        <p>{t("install.android.open_chrome")}</p>
        <Steps title={t("install.android.title")} keys={androidInstall} />
      </>
    ) : null;

  if (view === "needs_home") {
    return (
      <>
        <Alert tone="warn">
          <p>{t("install.iphone.notifications_need_home")}</p>
        </Alert>
        <p>{t("install.iphone.open_safari")}</p>
        <Steps title={t("install.iphone.title")} keys={iphoneInstall} />
        <Alert tone="info">
          <p>{t("install.iphone.need_ios")}</p>
        </Alert>
        <p className="muted">{t("install.iphone.why_again")}</p>
        <div className="actions">{later}</div>
      </>
    );
  }

  if (view === "ios_old") {
    return (
      <>
        <Alert tone="warn">
          <p>{t("install.iphone.too_old")}</p>
        </Alert>
        <div className="actions">{later}</div>
      </>
    );
  }

  if (view === "unsupported" || view === "unavailable") {
    return (
      <>
        <Alert tone="warn">
          <p>{t("notify.err_unsupported")}</p>
        </Alert>
        <div className="actions">{later}</div>
      </>
    );
  }

  if (view === "blocked") {
    return (
      <>
        <Alert tone="warn" title={t("notify.blocked.title")}>
          <p>{t("notify.blocked.body")}</p>
        </Alert>
        {platform !== "ios" && (
          <Steps
            title={t("notify.blocked.android_title")}
            keys={["notify.blocked.android_step1", "notify.blocked.android_step2", "notify.blocked.android_step3"]}
          />
        )}
        {platform === "android" && <p>{t("notify.blocked.android_chrome")}</p>}
        {platform === "ios" && (
          <Steps
            title={t("notify.blocked.iphone_title")}
            keys={["notify.blocked.iphone_step1", "notify.blocked.iphone_step2", "notify.blocked.iphone_step3"]}
          />
        )}
        <p className="muted">{t("notify.blocked.silent")}</p>
        <p className="muted">{t("notify.blocked.ask_coordinator")}</p>
        <div className="actions">
          <Button onClick={recheck}>{t("notify.blocked.recheck")}</Button>
          <ButtonLink variant="secondary" href={homeHref}>
            {t("notify.blocked.skip")}
          </ButtonLink>
        </div>
      </>
    );
  }

  if (view === "on") {
    return (
      <>
        <Alert tone="ok" title={t("notify.success_title")}>
          <p>{t("notify.success_body")}</p>
        </Alert>
        <p className="muted">{t("notify.status_on")}</p>
        <p className="muted">{t("install.shared_phone_note")}</p>
        {canTest && <TestButton />}
        <div className="actions">
          <ButtonLink href={homeHref}>{t("common.back")}</ButtonLink>
          <Button variant="secondary" onClick={turnOff}>
            {t("notify.turn_off")}
          </Button>
        </div>
      </>
    );
  }

  // "off", "asking", "failed", "offline": the allow button, with the reason above it if the last try failed.
  const asking = view === "asking";
  return (
    <>
      {standalone && <Alert tone="info" title={t("install.already_title")} />}
      {view === "failed" && (
        <Alert tone="bad">
          <p>{t("notify.err_subscribe_failed")}</p>
        </Alert>
      )}
      {view === "offline" && (
        <Alert tone="bad">
          <p>{t("notify.err_offline")}</p>
        </Alert>
      )}
      {installSteps}
      <section className="state-box" aria-labelledby="notify-title">
        <Icon name="bell" big />
        <h2 id="notify-title">{t("notify.title")}</h2>
        <p>{t("notify.explain")}</p>
        <p className="muted">{t("notify.explain_privacy")}</p>
        <p className="muted">{t("notify.explain_control")}</p>
        {asking && (
          <p role="status" aria-live="polite">
            <strong>{t("notify.waiting")}</strong>
          </p>
        )}
        <div className="actions" style={{ justifyContent: "center" }}>
          <Button onClick={allow} disabled={asking}>
            <Icon name="bell" />
            <span>{view === "failed" || view === "offline" ? t("common.retry") : t("notify.allow")}</span>
          </Button>
          {later}
        </div>
        <p className="muted">{t("notify.status_off")}</p>
      </section>
    </>
  );
}
