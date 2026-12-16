"use client";

import { useState, type FormEvent } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Choice, TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { t } from "@/lib/copy";

type State =
  | { step: "idle" }
  | { step: "working" }
  | { step: "ready"; fileName: string }
  | { step: "error"; message: string };

function fileNameOf(header: string | null): string {
  return /filename="([^"]+)"/.exec(header ?? "")?.[1] ?? "export";
}

/**
 * Asks the file route for the export and saves what comes back. The file only ever lives in this
 * page's memory until it is saved; nothing is stored on the server (rule 7).
 */
export function ExportForm({ groupId }: { groupId: string }) {
  const [dates, setDates] = useState(false);
  const [state, setState] = useState<State>({ step: "idle" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("timeZone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (!dates) {
      form.delete("from");
      form.delete("to");
    }
    setState({ step: "working" });
    try {
      const response = await fetch(`/admin/groups/${groupId}/export/file`, { method: "POST", body: form });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        return setState({ step: "error", message: body?.message ?? t("history.export.err") });
      }
      const fileName = fileNameOf(response.headers.get("content-disposition"));
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setState({ step: "ready", fileName });
    } catch {
      setState({ step: "error", message: t("history.export.err") });
    }
  }

  const working = state.step === "working";
  return (
    <form onSubmit={submit} className="card">
      <p>{t("history.export.intro")}</p>
      {state.step === "error" && <Alert tone="bad">{state.message}</Alert>}
      {state.step === "working" && <Alert tone="info">{t("history.export.working")}</Alert>}
      {state.step === "ready" && (
        <Alert tone="ok" title={t("history.export.ready_title")}>
          <p>{state.fileName}</p>
          <p>{t("history.export.success_logged")}</p>
        </Alert>
      )}
      <fieldset>
        <legend>{t("history.export.format.label")}</legend>
        <Choice type="radio" name="format" value="pdf" defaultChecked label={t("history.export.format.pdf")} />
        <Choice type="radio" name="format" value="csv" label={t("history.export.format.csv")} />
      </fieldset>
      <fieldset>
        <legend>{t("history.export.range.label")}</legend>
        <Choice
          type="radio"
          name="range"
          value="all"
          checked={!dates}
          onChange={() => setDates(false)}
          label={t("history.export.range.all")}
        />
        <Choice
          type="radio"
          name="range"
          value="dates"
          checked={dates}
          onChange={() => setDates(true)}
          label={t("history.export.range.dates")}
        />
        {dates && (
          <div className="filters">
            <TextField type="date" name="from" label={t("history.filter.from")} required />
            <TextField type="date" name="to" label={t("history.filter.to")} required />
          </div>
        )}
      </fieldset>
      <fieldset>
        <legend>{t("history.export.include_hidden.label")}</legend>
        <Choice type="radio" name="includeHidden" value="true" defaultChecked label={t("history.export.include_hidden.yes")} />
        <Choice type="radio" name="includeHidden" value="false" label={t("history.export.include_hidden.no")} />
      </fieldset>
      <p className="hint">{t("history.export.includes_note")}</p>
      <p className="hint">{t("history.export.privacy_note")}</p>
      <p className="hint">{t("history.export.keep_safe")}</p>
      <div className="actions">
        <Button type="submit" disabled={working}>
          <Icon name="download" />
          <span>{working ? t("common.loading") : t("history.export.submit")}</span>
        </Button>
        <ButtonLink variant="secondary" href={`/admin/groups/${groupId}/history`}>
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
