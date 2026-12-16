"use client";

import { Fragment, useSyncExternalStore } from "react";

import { LocalTime } from "@/components/ui/local-time";
import type { ChatMessageRow } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";
import { dayKey } from "@/lib/format";

import { PdfAttachment, PhotoAttachment } from "./attachment";

const noSubscribe = () => () => {};

/** False on the server and while hydrating: the day a message falls on depends on the viewer's zone. */
function useInBrowser(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}

/**
 * The messages, oldest first, with a separator at each new day in the viewer's own zone. A hidden message
 * keeps its sender and time and says "Removed by admin"; nothing else of it is shown (rule 6). Only a
 * name and a role label are shown for a sender, never a phone or email (rule 2).
 */
export function MessageList({ messages, label }: { messages: ChatMessageRow[]; label: string }) {
  const inBrowser = useInBrowser();
  return (
    <ol className="thread" role="log" aria-live="polite" aria-label={label}>
      {messages.map((message, index) => {
        const before = messages[index - 1];
        const separator = inBrowser && (!before || dayKey(before.created_at) !== dayKey(message.created_at));
        return (
          <Fragment key={message.id}>
            {separator && (
              <li className="day">
                <LocalTime iso={message.created_at} style="day" />
              </li>
            )}
            <MessageItem message={message} />
          </Fragment>
        );
      })}
    </ol>
  );
}

function MessageItem({ message }: { message: ChatMessageRow }) {
  const by = message.is_mine ? (
    <p className="by">{t("chat.sender.you")}</p>
  ) : (
    <p className="by">
      {message.sender_name} <span className="role">&middot; {message.sender_label}</span>
    </p>
  );

  if (message.is_hidden) {
    return (
      <li className={`msg removed${message.is_mine ? " mine" : ""}`} data-message-id={message.id}>
        {by}
        <p>{t("chat.message.removed")}</p>
        <LocalTime iso={message.created_at} style="time" />
      </li>
    );
  }

  return (
    <li className={`msg${message.is_mine ? " mine" : ""}`} data-message-id={message.id}>
      {by}
      {message.attachment_mime === "application/pdf" && <PdfAttachment messageId={message.id} size={message.attachment_size} />}
      {(message.attachment_mime === "image/jpeg" || message.attachment_mime === "image/png") && (
        <PhotoAttachment messageId={message.id} sender={message.sender_name} size={message.attachment_size} />
      )}
      {message.body && <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message.body}</p>}
      <LocalTime iso={message.created_at} style="time" />
    </li>
  );
}
