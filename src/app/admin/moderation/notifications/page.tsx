import Link from "next/link";

import { PageHead } from "@/components/ui/page-head";
import { PushHealthView } from "@/features/moderation/components/push-health-view";
import { PushHealthZone } from "@/features/moderation/components/push-health-zone";
import { parsePushHealth, parsePushSearch } from "@/features/moderation/push-health";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { createClient } from "@/lib/supabase/server";

export default async function NotificationHealthPage({
  searchParams,
}: PageProps<"/admin/moderation/notifications">) {
  await requireRole("admin");
  const { days, zone, given } = parsePushSearch(await searchParams);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("push_health", { p_days: days, p_tz: zone });
  // Never show the error itself; error.tsx says it in words.
  if (error) throw new Error("push_health failed");
  const health = parsePushHealth(data);
  const href = (n: number) =>
    `/admin/moderation/notifications?days=${n}${given ? `&tz=${encodeURIComponent(given)}` : ""}`;

  return (
    <div className="page wide">
      <PageHead
        title={t("flags.push.title")}
        intro={t("flags.push.intro")}
        back={{ href: "/admin/moderation", label: t("flags.title") }}
      />
      <PushHealthZone days={days} current={given} />
      <ul className="chips" aria-label={t("flags.push.range_label")}>
        <li>
          <Link href={href(7)} aria-current={days === 7 ? "true" : undefined}>
            {t("flags.push.range_7")}
          </Link>
        </li>
        <li>
          <Link href={href(30)} aria-current={days === 30 ? "true" : undefined}>
            {t("flags.push.range_30")}
          </Link>
        </li>
      </ul>
      <p className="hint">{t("flags.push.zone_note")}</p>
      <PushHealthView health={health} />
    </div>
  );
}
