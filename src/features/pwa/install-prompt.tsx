"use client";

import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/copy";

import { dismiss, getMode, getServerMode, install, subscribe } from "./install-store";
import { splitSteps } from "./platform";

/**
 * A dismissible card that helps put the app on the home screen. It is part of the page, not a pop-up.
 * `intro` is an optional line above the steps (for the student dashboard).
 */
export function InstallPrompt({ intro }: { intro?: string }) {
  const mode = useSyncExternalStore(subscribe, getMode, getServerMode);
  if (mode === "hidden") return null;

  if (mode === "done") {
    return (
      <div className="card" role="status">
        <p style={{ margin: 0 }}>{t("common.install_done")}</p>
      </div>
    );
  }

  const ios = mode === "ios";
  return (
    <section className="card" aria-labelledby="install-title">
      <h2 id="install-title">{t(ios ? "common.install_ios_title" : "common.install_title")}</h2>
      {intro ? <p>{intro}</p> : null}
      {ios ? (
        <>
          <ol>
            {splitSteps(t("common.install_ios_steps")).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="hint">{t("common.install_ios_why")}</p>
        </>
      ) : mode === "prompt" ? null : (
        <p>{t("common.install_android")}</p>
      )}
      <p className="hint">{t("common.install_shared_phone")}</p>
      <div className="actions">
        {mode === "prompt" ? (
          <Button onClick={() => void install()}>{t("common.install_button")}</Button>
        ) : null}
        <Button variant="secondary" onClick={dismiss}>
          {t("common.install_dismiss")}
        </Button>
      </div>
    </section>
  );
}
