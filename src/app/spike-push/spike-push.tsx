"use client";

import { useCallback, useEffect, useState } from "react";

const SW_URL = "/spike-sw.js";
const SW_SCOPE = "/spike-push";

type Env = {
  userAgent: string;
  standalone: boolean;
  serviceWorker: boolean;
  pushManager: boolean;
  notification: boolean;
  badging: boolean;
};

type LogLine = { at: string; text: string };

// Uint8Array.fromBase64 is missing before iOS 18.2, so convert by hand.
function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function readEnv(): Env {
  const nav = navigator as Navigator & { standalone?: boolean };
  return {
    userAgent: navigator.userAgent,
    standalone: window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true,
    serviceWorker: "serviceWorker" in navigator,
    pushManager: "PushManager" in window,
    notification: "Notification" in window,
    badging: "setAppBadge" in navigator,
  };
}

function isIos(userAgent: string) {
  // iPadOS reports itself as a Mac; touch points tell them apart.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && navigator.maxTouchPoints > 1);
}

export function SpikePush({ vapidPublicKey }: { vapidPublicKey: string }) {
  const [env, setEnv] = useState<Env | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [subscription, setSubscription] = useState<PushSubscriptionJSON | null>(null);
  const [badge, setBadge] = useState(1);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<LogLine[]>([]);

  const note = useCallback((text: string) => {
    setLog((lines) => [{ at: new Date().toLocaleTimeString(), text }, ...lines].slice(0, 50));
  }, []);

  useEffect(() => {
    const current = readEnv();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only values once after hydration
    setEnv(current);
    setPermission(current.notification ? Notification.permission : "unsupported");
    if (!current.serviceWorker) return;

    const onMessage = (event: MessageEvent) => note(`service worker: ${JSON.stringify(event.data)}`);
    navigator.serviceWorker.addEventListener("message", onMessage);

    navigator.serviceWorker
      .register(SW_URL, { scope: SW_SCOPE, updateViaCache: "none" })
      .then(async (reg) => {
        setRegistration(reg);
        note(`registered ${SW_URL} (scope ${reg.scope})`);
        if (!("pushManager" in reg)) return;
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          setSubscription(existing.toJSON());
          note("found an existing subscription");
        }
      })
      .catch((error: Error) => note(`register failed: ${error.name}: ${error.message}`));

    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [note]);

  async function subscribe() {
    setBusy(true);
    try {
      // Ask first, inside the tap: Safari only shows the prompt from a user gesture.
      const answer = await Notification.requestPermission();
      setPermission(answer);
      note(`permission: ${answer}`);
      if (answer !== "granted") return;

      const reg = registration ?? (await navigator.serviceWorker.ready);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToBytes(vapidPublicKey),
      });
      setSubscription(sub.toJSON());
      note(`subscribed: ${new URL(sub.endpoint).hostname}`);
    } catch (error) {
      const e = error as Error;
      note(`subscribe failed: ${e.name}: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function unsubscribe() {
    const sub = await registration?.pushManager.getSubscription();
    const done = await sub?.unsubscribe();
    setSubscription(null);
    note(`unsubscribed: ${String(done ?? "no subscription")}`);
  }

  async function send(delaySeconds: number) {
    if (!subscription) return;
    setBusy(true);
    try {
      const response = await fetch("/spike-push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription, badge, delaySeconds }),
      });
      note(`send (${delaySeconds}s, badge ${badge}): HTTP ${response.status} ${JSON.stringify(await response.json())}`);
      setBadge((n) => n + 1);
    } catch (error) {
      note(`send failed: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function setAppBadge(count: number | null) {
    if (!("setAppBadge" in navigator)) {
      note("navigator.setAppBadge is not available here");
      return;
    }
    try {
      if (count === null) await navigator.clearAppBadge();
      else await navigator.setAppBadge(count);
      note(count === null ? "badge cleared" : `badge set to ${count}`);
    } catch (error) {
      const e = error as Error;
      note(`badge failed: ${e.name}: ${e.message}`);
    }
  }

  async function copySubscription() {
    if (!subscription) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(subscription));
      note("subscription copied");
    } catch (error) {
      note(`copy failed: ${(error as Error).message}`);
    }
  }

  if (!env) return <main className="p-4">Loading…</main>;

  const needsInstall = isIos(env.userAgent) && !env.standalone;
  const canPush = env.serviceWorker && env.pushManager && env.notification && vapidPublicKey !== "";
  const button = "rounded-md bg-blue-700 px-3 py-2 text-white disabled:opacity-40";
  const ghost = "rounded-md border border-slate-400 px-3 py-2 disabled:opacity-40";

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4 text-sm">
      <h1 className="text-xl font-semibold">Push and badge spike</h1>

      {needsInstall && (
        <p className="rounded-md bg-amber-100 p-3">
          On iPhone, push works only from the home-screen app (iOS 16.4 or later). In Safari tap Share, then
          <strong> Add to Home Screen</strong>, then open <strong>Push spike</strong> from the home screen.
        </p>
      )}

      <section className="rounded-md border border-slate-300 p-3">
        <h2 className="mb-2 font-semibold">This device</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt>Installed (standalone)</dt>
          <dd>{String(env.standalone)}</dd>
          <dt>Service worker</dt>
          <dd>{String(env.serviceWorker)}</dd>
          <dt>PushManager</dt>
          <dd>{String(env.pushManager)}</dd>
          <dt>Notification</dt>
          <dd>{String(env.notification)}</dd>
          <dt>setAppBadge</dt>
          <dd>{String(env.badging)}</dd>
          <dt>Permission</dt>
          <dd>{permission}</dd>
          <dt>VAPID key</dt>
          <dd>{vapidPublicKey ? "set" : "missing"}</dd>
          <dt>User agent</dt>
          <dd className="break-all">{env.userAgent}</dd>
        </dl>
      </section>

      <section className="flex flex-col gap-2 rounded-md border border-slate-300 p-3">
        <h2 className="font-semibold">Push</h2>
        {!subscription ? (
          <button className={button} disabled={!canPush || busy || permission === "denied"} onClick={subscribe}>
            Allow notifications and subscribe
          </button>
        ) : (
          <>
            <p className="break-all">
              Subscribed to <strong>{new URL(subscription.endpoint ?? "https://unknown").hostname}</strong>
            </p>
            <pre className="max-h-40 overflow-auto rounded bg-slate-100 p-2 text-xs">
              {JSON.stringify(subscription, null, 2)}
            </pre>
            <label className="flex items-center gap-2">
              Badge number to send
              <input
                type="number"
                min={0}
                max={999}
                value={badge}
                onChange={(e) => setBadge(Number(e.target.value))}
                className="w-20 rounded border border-slate-400 px-2 py-1"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button className={button} disabled={busy} onClick={() => send(0)}>
                Send test push now
              </button>
              <button className={button} disabled={busy} onClick={() => send(10)}>
                Send in 10 s (lock the phone)
              </button>
              <button className={ghost} onClick={copySubscription}>
                Copy subscription
              </button>
              <button className={ghost} onClick={unsubscribe}>
                Unsubscribe
              </button>
            </div>
          </>
        )}
        {permission === "denied" && (
          <p>Notifications are blocked for this site. Allow them in the phone&apos;s settings, then reload.</p>
        )}
      </section>

      <section className="flex flex-col gap-2 rounded-md border border-slate-300 p-3">
        <h2 className="font-semibold">Icon badge (from the page)</h2>
        <div className="flex flex-wrap gap-2">
          <button className={button} onClick={() => setAppBadge(3)}>
            Set badge to 3
          </button>
          <button className={button} onClick={() => setAppBadge(0)}>
            Set badge to 0
          </button>
          <button className={ghost} onClick={() => setAppBadge(null)}>
            Clear badge
          </button>
        </div>
        <p className="text-slate-600">Go to the home screen to look at the icon after each tap.</p>
      </section>

      <section className="rounded-md border border-slate-300 p-3">
        <h2 className="mb-2 font-semibold">Log</h2>
        <ol className="flex flex-col gap-1 font-mono text-xs">
          {log.map((line, i) => (
            <li key={i} className="break-all">
              {line.at} {line.text}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
