"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button, ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { t } from "@/lib/copy";

import { publishHomework } from "../actions";
import { studentCount } from "../choices";

/**
 * The one button that publishes. It sends once, however often it is tapped: the ref answers
 * immediately, before React has had time to switch the button off.
 */
export function PublishButton({ homeworkId, count }: { homeworkId: string; count: number }) {
  const router = useRouter();
  const sending = useRef(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function publish() {
    if (sending.current) return;
    sending.current = true;
    setWorking(true);
    setMessage(null);
    const form = new FormData();
    form.set("homeworkId", homeworkId);
    let failure: string | null = null;
    try {
      const result = await publishHomework(form);
      if (result.ok) {
        // Only the id travels: the next page reads everything else from the database. The button stays
        // off until the page changes, so a late tap cannot send again.
        router.push(
          result.data.count === null ? `/teacher/homework/${homeworkId}` : `/teacher/homework?published=${homeworkId}`,
        );
        return;
      }
      failure = result.message;
    } catch {
      failure = t("common.error_offline");
    }
    setMessage(failure);
    sending.current = false;
    setWorking(false);
  }

  return (
    <>
      {message && (
        <Alert tone="bad" title="Not published. Nothing was sent to students.">
          <p>{message}</p>
        </Alert>
      )}
      <div className="actions">
        <Button onClick={() => void publish()} disabled={working} aria-busy={working}>
          <Icon name="send" />
          {working ? "Publishing" : `Publish for ${studentCount(count)}`}
        </Button>
        <ButtonLink variant="secondary" href={`/teacher/homework/${homeworkId}/edit`}>
          Back to edit
        </ButtonLink>
      </div>
    </>
  );
}
