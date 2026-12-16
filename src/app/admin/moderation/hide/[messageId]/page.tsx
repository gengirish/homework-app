import { notFound } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { LocalTime } from "@/components/ui/local-time";
import { PageHead } from "@/components/ui/page-head";
import { HideForm } from "@/features/moderation/components/hide-form";
import { MessageQuote } from "@/features/moderation/components/message-quote";
import { getMessageForHide } from "@/features/moderation/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function HideMessagePage({ params }: PageProps<"/admin/moderation/hide/[messageId]">) {
  await requireRole("admin");
  const { messageId } = await params;
  const message = await getMessageForHide(messageId);
  if (!message) notFound();

  return (
    <div className="page">
      <PageHead title={t("flags.hide.title")} back={{ href: "/admin/moderation", label: t("flags.title") }} />
      <div className="review">
        <p className="meta">
          {t("flags.row.from", { sender: message.senderName, group: message.groupName })} ·{" "}
          <LocalTime iso={message.createdAt} />
        </p>
        <MessageQuote body={message.body} mime={message.attachmentMime} />
      </div>
      {message.hidden ? (
        <Alert tone="warn">{t("flags.hide.err_already")}</Alert>
      ) : (
        <HideForm messageId={message.messageId} cancelHref="/admin/moderation" />
      )}
    </div>
  );
}
