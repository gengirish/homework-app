"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { t } from "@/lib/copy";

import { openFile } from "@/features/files/actions";

import { useInView } from "../hooks";
import { sizeMb } from "../model";

/**
 * Opening a file (rule 7): the link lives 60 seconds and is made on every tap, and for each photo as it
 * scrolls into view. It is held only in this component's state for the <img>: never stored or logged.
 */
async function freshUrl(messageId: string): Promise<string | null> {
  try {
    const result = await openFile({ messageId });
    return result.ok ? result.data.url : null;
  } catch {
    return null;
  }
}

/**
 * Opens a file in its own tab. The tab is opened first, in the tap, because browsers refuse a tab
 * opened after waiting; it is pointed at the new link when that arrives. Resolves false if there was none.
 */
export async function openInTab(messageId: string): Promise<boolean> {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  const url = await freshUrl(messageId);
  if (!url) {
    tab?.close();
    return false;
  }
  if (tab) tab.location.href = url;
  else window.location.assign(url);
  return true;
}

export function PhotoAttachment({ messageId, sender, size }: { messageId: string; sender: string; size: number | null }) {
  const holder = useRef<HTMLDivElement>(null);
  const visible = useInView(holder);
  const [src, setSrc] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const asked = useRef(false);

  const load = async () => {
    setState("loading");
    const url = await freshUrl(messageId);
    if (url) {
      setSrc(url);
      setState("idle");
    } else {
      setState("failed");
    }
  };

  // One link when the photo comes into view; a failed one waits for a tap.
  useEffect(() => {
    if (visible && !asked.current) {
      asked.current = true;
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load only reads messageId
  }, [visible]);

  const open = async () => {
    if (!(await openInTab(messageId))) setState("failed");
  };

  return (
    <div ref={holder}>
      {src && state !== "failed" ? (
        <button type="button" className="photo" onClick={() => void open()} aria-label={t("chat.message.photo_open")}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a 60-second signed link, not an optimisable asset */}
          <img src={src} alt={t("chat.message.photo_alt", { sender })} onError={() => setState("failed")} style={{ width: "100%", display: "block" }} />
          {size !== null && <span className="cap">{t("file.photo_label")} &middot; {t("file.size_mb", { size: sizeMb(size) })}</span>}
        </button>
      ) : state === "failed" ? (
        <button type="button" className="photo" onClick={() => void load()}>
          <span className="ph">
            <Icon name="alert" />
          </span>
          <span className="cap">{t("chat.message.photo_err")}</span>
        </button>
      ) : (
        <div className="photo" role="status">
          <span className="ph">
            <Icon name="file" />
          </span>
          <span className="cap">{t("chat.message.photo_loading")}</span>
        </div>
      )}
    </div>
  );
}

export function PdfAttachment({ messageId, size }: { messageId: string; size: number | null }) {
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const open = async () => {
    setBusy(true);
    setFailed(!(await openInTab(messageId)));
    setBusy(false);
  };

  return (
    <div className="file-card">
      <Icon name="file" />
      <div className="name">
        {t("file.pdf_label")}
        {size !== null && <span className="size">{t("chat.message.pdf_pages", { size: sizeMb(size) })}</span>}
        {failed && <span className="size">{t("chat.message.pdf_err")}</span>}
      </div>
      <Button small variant="secondary" disabled={busy} onClick={() => void open()}>
        {t("chat.message.pdf_open")}
      </Button>
    </div>
  );
}
