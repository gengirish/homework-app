"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Alert, StateBox } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import type { ChatMessageRow } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";

import { markRead, readMessages, type Read } from "../api";
import { useGroupChannel, useInView, useOnline, useRefresh } from "../hooks";
import { PAGE_SIZE, hideInList, initials, mergeMessages, newestAt, type ReadFailure } from "../model";
import { Composer } from "./composer";
import { MessageList } from "./message-list";

export type ChatGroup = { id: string; name: string; subject: string; className: string; members: number };

/** How long the "not available" message stays before the screen goes back to My groups. */
export const LEAVE_MS = 2500;
/** The most one catch-up read returns; a full page means there may be more. */
const CATCH_UP = 100;

/**
 * One group's chat. The server gives the first page; after that the page keeps itself current: a live
 * hint from the channel, and a full read on join, on reconnect, on return to the front and every 60 s
 * (the channel is only a hint, and a restart of the database drops the first broadcast).
 * A read that answers not_found means the group is gone for this person (rule 8): show why, then leave.
 */
export function ChatView({ group, initial }: { group: ChatGroup; initial: ChatMessageRow[] }) {
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [hasMore, setHasMore] = useState(initial.length >= PAGE_SIZE);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [problem, setProblem] = useState<"offline" | "failed" | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const [gone, setGone] = useState(false);
  const [seenId, setSeenId] = useState<string | null>(initial.at(-1)?.id ?? null);
  const online = useOnline();

  const held = useRef(initial);
  const running = useRef(false);
  const again = useRef<"full" | "quick" | null>(null);
  const marked = useRef<string | null>(null);
  const forceBottom = useRef(true);
  const bottom = useRef<HTMLDivElement>(null);
  const atBottom = useInView(bottom);

  const takeAgain = () => again.current;
  const commit = useCallback((next: ChatMessageRow[]) => {
    held.current = next;
    setMessages(next);
  }, []);

  /** Returns true when the read worked; handles every way it can fail. */
  const settle = useCallback(
    <T,>(result: Read<T>): result is Extract<Read<T>, { ok: true }> => {
      if (result.ok) {
        setProblem(null);
        return true;
      }
      const kind: ReadFailure = result.kind;
      if (kind === "not_found") setGone(true);
      else if (kind === "session") router.refresh();
      else setProblem(kind === "offline" ? "offline" : "failed");
      return false;
    },
    [router],
  );

  /** One read pass. False when a read failed, so the loop stops. */
  const pass = useCallback(
    async (full: boolean): Promise<boolean> => {
      for (;;) {
        const after = newestAt(held.current);
        const result = await readMessages({ groupId: group.id, after, limit: CATCH_UP });
        if (!settle(result)) return false;
        if (result.data.length > 0) commit(mergeMessages(held.current, result.data));
        if (result.data.length < CATCH_UP || !after) break;
      }
      if (full) {
        // Everything on screen is read again, back to the oldest message held (pages loaded with "Show
        // earlier" included), so a hide the channel missed never leaves the words showing (rule 6).
        const oldest = held.current[0]?.created_at ?? null;
        let before: string | null = null;
        for (;;) {
          const page = await readMessages({ groupId: group.id, before, limit: CATCH_UP });
          if (!settle(page)) return false;
          if (page.data.length > 0) commit(mergeMessages(held.current, page.data));
          const first = page.data[0]?.created_at ?? null;
          if (page.data.length < CATCH_UP || !first || !oldest || first <= oldest) break;
          before = first;
        }
      }
      return true;
    },
    [commit, group.id, settle],
  );

  /**
   * Reads what is new: everything after the newest message held. A full read also reads every message
   * held again, which is how a hide that the channel missed shows up. A request that comes while one is
   * running is folded into one more pass.
   */
  const sync = useCallback(
    async (full: boolean) => {
      if (running.current) {
        again.current = full || again.current === "full" ? "full" : "quick";
        return;
      }
      running.current = true;
      try {
        let next: "full" | "quick" | null = full ? "full" : "quick";
        while (next) {
          again.current = null;
          if (!(await pass(next === "full"))) break;
          next = takeAgain();
        }
      } finally {
        running.current = false;
        again.current = null;
      }
    },
    [pass],
  );

  useGroupChannel(group.id, {
    created: () => void sync(false),
    hidden: (messageId) => commit(hideInList(held.current, messageId)),
    joined: () => {
      setReconnecting(false);
      void sync(true);
    },
    lost: () => setReconnecting(true),
  });
  useRefresh(() => void sync(true));

  // Leaving: say why for a moment, then go back to the list.
  useEffect(() => {
    if (!gone) return;
    const timer = window.setTimeout(() => router.replace("/chat?gone=1"), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [gone, router]);

  const newest = messages.at(-1)?.id ?? null;

  // Mark read: the newest message shown, once the end of the thread is in view and the page is in front.
  useEffect(() => {
    if (!newest || !atBottom || gone || marked.current === newest) return;
    if (document.visibilityState !== "visible") return;
    marked.current = newest;
    void markRead(group.id, newest).then((result) => {
      if (!result.ok) {
        marked.current = null;
        if (result.kind === "not_found") setGone(true);
      }
    });
  }, [newest, atBottom, gone, group.id]);

  // Follow new messages only while the person is at the end; otherwise offer "Go to latest".
  if (atBottom && newest && seenId !== newest) setSeenId(newest);
  useEffect(() => {
    if (forceBottom.current || atBottom) {
      bottom.current?.scrollIntoView?.({ block: "end" });
      forceBottom.current = false;
    }
    // Only when messages change; atBottom flipping must not drag the page down.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  const unseen = useMemo(() => {
    const at = seenId ? messages.findIndex((message) => message.id === seenId) : -1;
    return messages.slice(at + 1).filter((message) => !message.is_mine).length;
  }, [messages, seenId]);

  const showEarlier = async () => {
    const before = messages[0]?.created_at;
    if (!before || loadingOlder) return;
    setLoadingOlder(true);
    const result = await readMessages({ groupId: group.id, before, limit: PAGE_SIZE });
    setLoadingOlder(false);
    if (!settle(result)) return;
    commit(mergeMessages(held.current, result.data));
    setHasMore(result.data.length >= PAGE_SIZE);
  };

  if (gone) {
    return (
      <div className="page centered">
        <StateBox icon="lock" heading="h1" title={t("chat.err.not_found")} text={t("chat.err.removed_from_group")}>
          <ButtonLink variant="secondary" href="/chat?gone=1">
            {t("chat.header.back")}
          </ButtonLink>
        </StateBox>
      </div>
    );
  }

  const meta = [group.subject, group.className, t("chat.header.members", { count: group.members })].join(" · ");

  return (
    <div className="page centered">
      <Link className="crumb btn quiet small" href="/chat">
        <Icon name="back" />
        <span>{t("chat.header.back")}</span>
      </Link>
      <section className="chat" aria-labelledby="chat-title">
        <div className="chat-head">
          <span className="avatar" aria-hidden="true">
            {initials(group.name)}
          </span>
          <div className="grow">
            <h1 id="chat-title" style={{ margin: 0, fontSize: "1.125rem" }}>
              {group.name}
            </h1>
            <p className="item-meta">{meta}</p>
          </div>
          <Link className="btn quiet small" href={`/chat/${group.id}/info`}>
            <Icon name="info" />
            <span>{t("chat.header.info")}</span>
          </Link>
        </div>
        {(!online || problem) && (
          <Alert tone="warn">
            <p>{t(!online || problem === "offline" ? "chat.err.offline" : "chat.err.load")}</p>
            {online && problem && (
              <Button small variant="secondary" onClick={() => void sync(true)}>
                {t("common.retry")}
              </Button>
            )}
          </Alert>
        )}
        {reconnecting && online && !problem && (
          <p className="muted pad" role="status">
            {t("chat.err.reconnecting")}
          </p>
        )}
        {hasMore ? (
          <div className="pad">
            <Button small variant="secondary" disabled={loadingOlder} onClick={() => void showEarlier()}>
              {loadingOlder ? t("chat.loading_older") : t("chat.load_older")}
            </Button>
          </div>
        ) : (
          messages.length > 0 && <p className="muted pad">{t("chat.no_more")}</p>
        )}
        {messages.length === 0 ? (
          <div className="thread center">
            <div>
              <h2>{t("chat.empty.title")}</h2>
              <p className="muted">{t("chat.empty.body")}</p>
            </div>
          </div>
        ) : (
          <MessageList messages={messages} label={group.name} />
        )}
        <div ref={bottom} aria-hidden="true" />
        {unseen > 0 && !atBottom && (
          <div className="pad">
            <Button
              small
              onClick={() => {
                bottom.current?.scrollIntoView?.({ block: "end" });
              }}
            >
              {t(unseen === 1 ? "chat.new_messages_one" : "chat.new_messages", { count: unseen })} &middot; {t("chat.jump_latest")}
            </Button>
          </div>
        )}
        <Composer
          groupId={group.id}
          onSent={() => {
            forceBottom.current = true;
            void sync(false);
          }}
        />
      </section>
    </div>
  );
}
