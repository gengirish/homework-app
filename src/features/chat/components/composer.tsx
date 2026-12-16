"use client";

import { useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { MAX_FILE_BYTES } from "@/lib/contracts/files";
import { MESSAGE_MAX } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";

import { sendAttachment } from "@/features/files/actions";

import { sendMessage } from "../actions";
import { clientIdKeeper, sizeMb } from "../model";
import { prepareFile, uploadPrepared, type Prepared } from "../upload";

type Stage = "idle" | "preparing" | "uploading" | "sending";

const COUNT_FROM = 1800;
const accepts = "image/jpeg,image/png,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.heic,.heif,.pdf";

/**
 * The composer: text up to 2,000 characters, or one photo or PDF with a note. The client id is made
 * once for a message and kept through every retry, so a poor connection never stores it twice (MC52).
 * A failed send stays here with its text or file and a button to try again.
 */
export function Composer({ groupId, onSent }: { groupId: string; onSent: () => void }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<{ prepared: Prepared; label: string } | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const keeper = useRef(clientIdKeeper());
  const cancelled = useRef(false);
  const picker = useRef<HTMLInputElement>(null);

  const busy = stage !== "idle";
  const tooLong = text.trim().length > MESSAGE_MAX;
  const canSend = !busy && !tooLong && (text.trim().length > 0 || file !== null);

  const edit = (value: string) => {
    // Edited text is a different message, so it gets its own id.
    keeper.current.reset();
    setText(value);
    setError(null);
  };

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    keeper.current.reset();
    setError(null);
    setStage("preparing");
    const result = await prepareFile(chosen);
    setStage("idle");
    if (!result.ok) return setError(result.message);
    const kind = result.data.mime === "application/pdf" ? t("file.pdf_label") : t("file.photo_label");
    setFile({ prepared: result.data, label: `${kind}, ${t("file.size_mb", { size: sizeMb(result.data.blob.size) })}` });
  };

  const clear = () => {
    keeper.current.reset();
    setText("");
    setFile(null);
    setError(null);
  };

  const send = async () => {
    if (busy) return;
    const body = text.trim();
    if (!file && !body) return setError(t("chat.composer.err_empty"));
    if (body.length > MESSAGE_MAX) return setError(t("chat.composer.err_too_long"));
    if (typeof navigator !== "undefined" && navigator.onLine === false) return setError(t("chat.composer.err_offline"));

    const clientId = keeper.current.get();
    setError(null);
    cancelled.current = false;
    try {
      let result;
      if (file) {
        if (file.prepared.blob.size > MAX_FILE_BYTES) return setError(t("file.err_too_large"));
        setStage("uploading");
        const uploaded = await uploadPrepared({
          groupId,
          prepared: file.prepared,
          cancelled: () => cancelled.current,
        });
        if (cancelled.current) return;
        if (!uploaded.ok) return setError(uploaded.message);
        setStage("sending");
        result = await sendAttachment({ groupId, clientId, path: uploaded.data.path, body });
      } else {
        setStage("sending");
        result = await sendMessage({ groupId, clientId, body });
      }
      if (cancelled.current) return;
      if (!result.ok) return setError(result.message);
      keeper.current.reset();
      setText("");
      setFile(null);
      onSent();
    } catch {
      // The request never reached us or never came back. The text and the id stay for the retry.
      setError(t(navigator.onLine === false ? "chat.composer.err_offline" : "chat.composer.err_send_failed"));
    } finally {
      setStage("idle");
    }
  };

  const cancel = () => {
    cancelled.current = true;
    setStage("idle");
    setError(t("file.err_upload_stopped"));
  };

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  };

  const hasDraft = text.length > 0 || file !== null;
  const lines = Math.min(5, Math.max(1, text.split("\n").length));

  return (
    <div>
      {error && (
        <Alert tone="bad">
          <p>{error}</p>
          {hasDraft && !busy && (
            <div className="row">
              <Button small variant="secondary" onClick={() => void send()}>
                {t("chat.composer.retry")}
              </Button>
              <Button small variant="quiet" onClick={clear}>
                {t("chat.composer.discard")}
              </Button>
            </div>
          )}
        </Alert>
      )}
      {stage === "preparing" && (
        <p className="muted pad" role="status">
          {t("file.converting")}
        </p>
      )}
      {file && (
        <div className="file-card">
          <Icon name="file" />
          <div className="name">{file.label}</div>
          {!busy && (
            <Button small variant="quiet" onClick={() => setFile(null)} aria-label={t("file.remove_selected")}>
              <Icon name="x" />
            </Button>
          )}
        </div>
      )}
      {(stage === "uploading" || stage === "sending") && (
        <p className="muted pad" role="status">
          {t(stage === "uploading" ? "file.uploading_short" : "chat.composer.sending")}{" "}
          {stage === "uploading" && (
            <Button small variant="quiet" onClick={cancel}>
              {t("common.cancel")}
            </Button>
          )}
        </p>
      )}
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          ref={picker}
          type="file"
          accept={accepts}
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="file-input"
          onChange={(event) => void choose(event)}
        />
        <Button
          variant="secondary"
          className="icon"
          aria-label={t("chat.composer.attach")}
          title={t("file.rules")}
          disabled={busy}
          onClick={() => picker.current?.click()}
        >
          <Icon name="upload" />
        </Button>
        <div className="field">
          <label htmlFor="chat-message" className="visually-hidden">
            {t("chat.composer.placeholder")}
          </label>
          <textarea
            id="chat-message"
            rows={lines}
            value={text}
            placeholder={t(file ? "chat.composer.caption_placeholder" : "chat.composer.placeholder")}
            aria-invalid={tooLong || undefined}
            aria-describedby="chat-count"
            onChange={(event) => edit(event.target.value)}
            onKeyDown={onKey}
          />
          <p id="chat-count" className={tooLong ? "muted" : "visually-hidden"} aria-live="polite">
            {text.length >= COUNT_FROM ? t("chat.composer.count", { count: text.length }) : ""}
            {tooLong ? ` ${t("chat.composer.err_too_long")}` : ""}
          </p>
        </div>
        <Button type="submit" className="icon" aria-label={t("chat.composer.send")} disabled={!canSend}>
          <Icon name="send" />
        </Button>
      </form>
      <p className="muted pad">{t("chat.composer.rule_note_short")}</p>
    </div>
  );
}
