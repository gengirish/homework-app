import { t } from "@/lib/copy";

/** The words of a message, or the kind of file it carries. A message with neither is shown as removed. */
export function MessageQuote({ body, mime }: { body: string | null; mime: string | null }) {
  const file = mime === "application/pdf" ? t("file.pdf_label") : mime ? t("file.photo_label") : null;
  return (
    <div className="quote">
      {body ? <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{body}</p> : null}
      {file && <p style={{ margin: 0 }}>{file}</p>}
      {!body && !file && <p style={{ margin: 0 }}>{t("history.export.removed_label")}</p>}
    </div>
  );
}
