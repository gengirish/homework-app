import type { ReactNode } from "react";

import { t } from "@/lib/copy";

import { Icon, type IconName } from "./icon";

type Tone = "ok" | "warn" | "bad" | "info";
const toneIcon: Record<Tone, IconName> = { ok: "check", warn: "alert", bad: "alert", info: "info" };

/** A message about something that happened. `bad` is read out at once by screen readers. */
export function Alert({ tone, title, children }: { tone: Tone; title?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`alert ${tone}`} role={tone === "bad" ? "alert" : "status"}>
      <Icon name={toneIcon[tone]} />
      <div>
        {title && <strong>{title}</strong>}
        {children}
      </div>
    </div>
  );
}

/** A status in words, with an icon, so that colour is never the only sign. */
export function Badge({
  tone = "neutral",
  icon,
  children,
}: {
  tone?: "ok" | "warn" | "bad" | "accent" | "neutral";
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <span className={`badge ${tone}`}>
      <Icon name={icon} />
      {children}
    </span>
  );
}

/** Fills the page when there is nothing to show, or no permission. `children` is the way out. */
export function StateBox({
  icon,
  title,
  text,
  heading: Heading = "h2",
  children,
}: {
  icon: IconName;
  title: string;
  text?: string;
  heading?: "h1" | "h2";
  children?: ReactNode;
}) {
  return (
    <div className="state-box">
      <Icon name={icon} big />
      <Heading>{title}</Heading>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

/** For `loading.tsx` files and `<Suspense>` fallbacks. */
export function Loading({ text = t("common.loading") }: { text?: string }) {
  return (
    <div role="status" aria-live="polite">
      <p className="muted">
        <strong>{text}</strong>
      </p>
      <div className="skel tall" />
      <div className="skel tall" />
      <div className="skel short" />
    </div>
  );
}
