import { LocalTime } from "@/components/ui/local-time";
import { t, type MessageKey } from "@/lib/copy";

const MARK = "\u0000";

/** A copy text with a {time} in it, where the time is a <LocalTime> in the viewer's own zone. */
export function TimedText({
  id,
  values,
  iso,
}: {
  id: MessageKey;
  values?: Record<string, string | number>;
  iso: string;
}) {
  const [before, after = ""] = t(id, { ...values, time: MARK }).split(MARK);
  return (
    <>
      {before}
      <LocalTime iso={iso} />
      {after}
    </>
  );
}
