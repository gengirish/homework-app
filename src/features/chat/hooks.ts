"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { createClient } from "@/lib/supabase/client";

import { hintId } from "./model";

/** The latest callback without restarting the effect that calls it. */
function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

export const REFRESH_MS = 60_000;

/**
 * Calls `run` when the page comes back to the front, when the connection returns and every 60 seconds
 * while it is in front. Nothing tells the app that a group was added, archived or lost, so it asks
 * again (design.md 8, G-rt-13). Not called on mount: the page already holds a first read.
 */
export function useRefresh(run: () => void, ms: number = REFRESH_MS): void {
  const latest = useLatest(run);
  useEffect(() => {
    const call = () => latest.current();
    const onVisible = () => {
      if (document.visibilityState === "visible") call();
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") call();
    }, ms);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", call);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", call);
      window.removeEventListener("focus", onVisible);
    };
  }, [latest, ms]);
}

/** True while the element is on screen. Where the browser has no observer, it counts as on screen. */
export function useInView(ref: RefObject<Element | null>): boolean {
  const [inView, setInView] = useState(typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) setInView(entry.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return inView;
}

/** Online or not, as the browser sees it. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

export type ChannelHandlers = {
  /** A message was stored. The id is only a hint: read again from the newest time held. */
  created: () => void;
  /** An admin hid this one. */
  hidden: (messageId: string) => void;
  /** The channel joined or joined again: read again, because a broadcast during a gap is lost. */
  joined: () => void;
  /** The channel dropped. */
  lost: () => void;
};

/**
 * Joins the group's private Broadcast channel `group:{id}` (design.md 8). The channel is only a hint:
 * the database sends ids, never text, and every message is read through group_messages.
 */
export function useGroupChannel(groupId: string, handlers: ChannelHandlers): void {
  const latest = useLatest(handlers);
  useEffect(() => {
    const supabase = createClient();
    let closed = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    void (async () => {
      try {
        // A private channel is checked against the person's token, so set it before joining.
        await supabase.realtime.setAuth();
      } catch {
        // Without it the join is refused and the reads below still work.
      }
      if (closed) return;
      channel = supabase
        .channel(`group:${groupId}`, { config: { private: true } })
        .on("broadcast", { event: "message_created" }, () => latest.current.created())
        .on("broadcast", { event: "message_hidden" }, (message) => {
          const id = hintId(message);
          if (id) latest.current.hidden(id);
        })
        .subscribe((status) => {
          if (status === "SUBSCRIBED") latest.current.joined();
          else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") latest.current.lost();
        });
    })();
    return () => {
      closed = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [groupId, latest]);
}
