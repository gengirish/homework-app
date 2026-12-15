"use client";

import { useSyncExternalStore } from "react";

import { t } from "@/lib/copy";
import { formatDate, formatDateTime, formatTime, relativeDay } from "@/lib/format";

const noSubscribe = () => () => {};

/** False while the server renders and the page hydrates; true once the browser knows its zone. */
function useInBrowser(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}

type Style = "time" | "date" | "datetime" | "day" | "list";

function text(iso: string, style: Style): string {
  const now = new Date();
  switch (style) {
    case "time":
      return formatTime(iso);
    case "date":
      return formatDate(iso, now);
    case "datetime":
      return formatDateTime(iso, now);
    // A day separator in the chat: Today, Yesterday or the date.
    case "day": {
      const day = relativeDay(iso, now);
      return day === "today" ? t("time.date_separator_today") : day === "yesterday" ? t("time.date_separator_yesterday") : formatDate(iso, now);
    }
    // The group list: the time today, Yesterday, or the date.
    case "list": {
      const day = relativeDay(iso, now);
      return day === "today" ? formatTime(iso) : day === "yesterday" ? t("time.yesterday") : formatDate(iso, now);
    }
  }
}

/**
 * A time in the viewer's own time zone (M13). The server can't know the zone, so the text appears
 * once the page is running in the browser; until then the element is empty but keeps its place.
 */
export function LocalTime({ iso, style = "datetime", className }: { iso: string; style?: Style; className?: string }) {
  const inBrowser = useInBrowser();
  return (
    <time dateTime={iso} className={className}>
      {inBrowser ? text(iso, style) : ""}
    </time>
  );
}
