import { StateBox } from "@/components/ui/feedback";
import { LocalTime } from "@/components/ui/local-time";
import { roleLabel } from "@/features/groups/people";
import type { PushHealth } from "@/lib/contracts/push";
import { t } from "@/lib/copy";

import { dayLabel, sumReasons } from "../push-health";

/** The sentence has {time} inside it, and the time must be a <LocalTime>, so the text is cut at the place. */
function LastSuccess({ iso }: { iso: string }) {
  const [before, after] = t("flags.push.last_success", { time: "\u0000" }).split("\u0000");
  return (
    <>
      {before}
      <LocalTime iso={iso} />
      {after}
    </>
  );
}

/** The numbers of push_health as a summary, a table by day, the reasons and the people with no device. */
export function PushHealthView({ health }: { health: PushHealth }) {
  const reasons = sumReasons(health.days);
  return (
    <>
      <p className="meta">
        {t("flags.push.devices", { count: health.devices })}{" "}
        {health.last_success_at ? (
          <LastSuccess iso={health.last_success_at} />
        ) : (
          t("flags.push.never")
        )}
      </p>
      <h2>{t("flags.push.days_title")}</h2>
      {health.days.length === 0 ? (
        <StateBox icon="bell" title={t("flags.push.empty_days")} />
      ) : (
        <table className="rt">
          <thead>
            <tr>
              <th scope="col">{t("flags.push.col_day")}</th>
              <th scope="col">{t("flags.push.col_sent")}</th>
              <th scope="col">{t("flags.push.col_failed")}</th>
              <th scope="col">{t("flags.push.col_skipped")}</th>
              <th scope="col">{t("flags.push.col_pending")}</th>
            </tr>
          </thead>
          <tbody>
            {health.days.map((row) => (
              <tr key={row.day}>
                <td data-label={t("flags.push.col_day")}>{dayLabel(row.day)}</td>
                <td data-label={t("flags.push.col_sent")}>{row.sent}</td>
                <td data-label={t("flags.push.col_failed")}>{row.failed}</td>
                <td data-label={t("flags.push.col_skipped")}>{row.skipped}</td>
                <td data-label={t("flags.push.col_pending")}>{row.pending}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {reasons.length > 0 && (
        <section aria-labelledby="push-reasons">
          <h2 id="push-reasons">{t("flags.push.reasons_title")}</h2>
          <ul>
            {reasons.map((reason) => (
              <li key={reason.code}>{t("flags.push.reason_row", { reason: reason.label, count: reason.count })}</li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="push-nodevice">
        <h2 id="push-nodevice">{t("flags.push.no_device_title", { count: health.no_device.length })}</h2>
        {health.no_device.length === 0 ? (
          <p className="hint">{t("flags.push.no_device_none")}</p>
        ) : (
          <>
            <p className="hint">{t("flags.push.no_device_hint")}</p>
            <ul>
              {health.no_device.map((person) => (
                <li key={person.person_id}>
                  {person.display_name} <span className="meta">{roleLabel({ role: person.role })}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
