import "server-only";

import { requireRole } from "@/lib/auth/session";
import { EXPORT_MAX_ROWS, exportForm } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";
import { errorCode, errorText } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

import { getGroup, isId } from "@/features/groups/queries";
import { buildCsv } from "@/features/moderation/export/csv";
import { buildPdf } from "@/features/moderation/export/pdf";
import { exportFileName, type ExportMeta, type ExportRow } from "@/features/moderation/export/shared";
import { allTimeRange, dayRange, localDay } from "@/features/moderation/zone";

/**
 * Makes the export file in memory and sends it as a download (design.md 12, MC43). It is never put in
 * Storage or on disk (rule 7). POST only, for admins, from our own pages: the Origin must match the
 * Host (CSRF). export_group writes its own audit entry; nothing here does.
 */

const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

function problem(status: number, message: string): Response {
  return Response.json({ message }, { status, headers: noStore });
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const text = (form: FormData, name: string): string | undefined => {
  const value = form.get(name);
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
};

export async function POST(request: Request, ctx: RouteContext<"/admin/groups/[id]/export/file">): Promise<Response> {
  const account = await requireRole("admin");
  if (!sameOrigin(request)) return problem(403, t("err.no_permission_item"));

  const { id } = await ctx.params;
  if (!isId(id)) return problem(404, t("err.not_available"));

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return problem(400, t("err.generic"));
  }
  const parsed = exportForm.safeParse({
    groupId: id,
    format: text(form, "format"),
    from: text(form, "from"),
    to: text(form, "to"),
    timeZone: text(form, "timeZone"),
    includeHidden: form.get("includeHidden") === "on" || form.get("includeHidden") === "true",
  });
  if (!parsed.success) return problem(400, t("err.generic"));
  const input = parsed.data;

  const now = new Date();
  const range = input.from && input.to ? dayRange(input.from, input.to, input.timeZone) : allTimeRange(now);

  const supabase = await createClient();
  // One JSON array, so the Data API's row cap (max_rows) never cuts a file short. The database refuses
  // more than EXPORT_MAX_ROWS with too_many_rows before building anything or writing the audit entry.
  const result = await supabase.rpc("export_group_json", {
    p_group_id: id,
    p_from: range.from.toISOString(),
    p_to: range.to.toISOString(),
    p_format: input.format,
  });
  if (result.error) {
    const code = errorCode(result.error);
    if (code === "too_many_rows") return problem(413, t("history.export.err_too_big"));
    return problem(code === "not_found" ? 404 : 400, errorText(result.error));
  }
  if (!Array.isArray(result.data)) return problem(500, t("history.export.err"));
  const rows = result.data as unknown as ExportRow[];
  if (rows.length === 0) return problem(422, t("history.export.err_empty"));
  if (rows.length > EXPORT_MAX_ROWS) return problem(413, t("history.export.err_too_big"));

  const group = await getGroup(id);
  const meta: ExportMeta = {
    groupName: group?.name ?? "",
    subject: group?.subject ?? "",
    className: group?.className ?? "",
    range: input.from && input.to ? `${input.from} to ${input.to}` : t("history.export.range.all"),
    exportedBy: account.display_name,
    exportedAt: now.toISOString(),
    zone: input.timeZone,
    includeHidden: input.includeHidden,
  };
  const fileName = exportFileName(meta.groupName, localDay(now, input.timeZone), input.format);

  let body: Buffer;
  try {
    body = input.format === "csv" ? Buffer.from(buildCsv(rows, meta), "utf8") : await buildPdf(rows, meta);
  } catch {
    return problem(500, t("history.export.err"));
  }
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: {
      ...noStore,
      "Content-Type": input.format === "csv" ? "text/csv; charset=utf-8" : "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
