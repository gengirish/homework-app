"use client";

import { useSyncExternalStore } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Select, TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

const noSubscribe = () => () => {};

/** The device's own time zone: empty while the server renders, so the days mean the admin's days (M13). */
function useZone(): string {
  return useSyncExternalStore(
    noSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "",
  );
}

type Props = {
  groupId: string;
  tab: string;
  from?: string;
  to?: string;
  sender?: string;
  type: string;
  senders: { id: string; name: string }[];
};

const types = [
  ["all", "history.filter.type_all"],
  ["text", "history.filter.type_text"],
  ["photo", "history.filter.type_photo"],
  ["pdf", "history.filter.type_pdf"],
  ["hidden", "history.filter.type_hidden"],
  ["flagged", "history.filter.type_flagged"],
] as const;

/** A plain GET form, so a filtered page has an address. The zone rides along as `tz`. */
export function HistoryFiltersForm({ groupId, tab, from, to, sender, type, senders }: Props) {
  const zone = useZone();
  const showType = tab === "messages";
  return (
    <form method="get" className="filters" action={`/admin/groups/${groupId}/history`}>
      <input type="hidden" name="tab" value={tab} />
      <input type="hidden" name="tz" value={zone} />
      <TextField type="date" name="from" label={t("history.filter.from")} defaultValue={from} />
      <TextField type="date" name="to" label={t("history.filter.to")} defaultValue={to} />
      <Select name="sender" label={t("history.filter.sender")} defaultValue={sender ?? ""}>
        <option value="">{t("history.filter.type_all")}</option>
        {senders.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </Select>
      {showType && (
        <Select name="type" label={t("history.filter.type")} defaultValue={type}>
          {types.map(([value, key]) => (
            <option key={value} value={value}>
              {t(key)}
            </option>
          ))}
        </Select>
      )}
      <div className="actions">
        <Button type="submit">{t("common.search")}</Button>
        <ButtonLink variant="quiet" href={`/admin/groups/${groupId}/history?tab=${tab}`}>
          {t("history.filter.clear")}
        </ButtonLink>
      </div>
    </form>
  );
}
