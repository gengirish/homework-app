"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { uploadFile } from "@/features/files/upload";
import type { UploadLimits } from "@/lib/contracts/files";
import { t } from "@/lib/copy";

import { planPick, uploadInOrder, type Item } from "../add-files";

/**
 * The input, the files being added, and the way on to handing in. `children` is the list of files
 * already saved, drawn by the server. The hand-in button is off while anything is uploading, or
 * when there is nothing to hand in, and says why.
 */
export function AddFiles({
  submissionId,
  savedCount,
  limits,
  handInHref,
  children,
}: {
  submissionId: string;
  savedCount: number;
  limits: UploadLimits;
  handInHref: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const [items, setItems] = useState<Item[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  // A ref as well as state: two quick picks must never start two runs.
  const running = useRef(false);
  // Until the server's list has the new files, the page would say there is nothing to hand in.
  const [refreshing, startRefresh] = useTransition();
  const uploading = progress !== null;
  const busy = uploading || refreshing;

  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);

  function change(key: number, patch: Partial<Item> | null) {
    setItems((all) => (patch === null ? all.filter((i) => i.key !== key) : all.map((i) => (i.key === key ? { ...i, ...patch } : i))));
  }

  async function run(toUpload: Item[]) {
    running.current = true;
    await uploadInOrder(
      toUpload,
      (file) => uploadFile({ kind: "submission_file", parentId: submissionId, file, limits }),
      change,
      (done, total) => setProgress({ done, total }),
    );
    running.current = false;
    setProgress(null);
    startRefresh(() => router.refresh());
  }

  async function pick(files: File[]) {
    if (files.length === 0 || running.current) return;
    const stillOpen = items.filter((i) => i.status !== "failed").length;
    const plan = planPick(files, savedCount + stillOpen, limits.maxFiles, nextKey.current);
    nextKey.current += files.length;
    setItems((all) => [...all, ...plan.items, ...plan.refused]);
    if (plan.items.length > 0) await run(plan.items);
  }

  async function retry(item: Item) {
    if (running.current) return;
    const room = limits.maxFiles - savedCount - items.filter((i) => i.status !== "failed").length;
    if (room < 1) {
      change(item.key, { message: t("student.homework.error_too_many_files", { max_count: limits.maxFiles }) });
      return;
    }
    await run([item]);
  }

  const noFiles = savedCount === 0;
  const reason = uploading
    ? t("student.homework.upload_progress", { done: progress.done, total: progress.total })
    : refreshing
      ? t("common.loading")
      : noFiles
        ? t("student.homework.submit_disabled_no_files")
        : null;

  return (
    <>
      <div className="field">
        <label htmlFor="add-files">{t("student.homework.add_files")}</label>
        <input
          id="add-files"
          ref={input}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.heic,.heif,image/jpeg,image/png,image/heic,image/heif,application/pdf"
          aria-describedby="add-files-hint"
          disabled={busy}
          onChange={(event) => {
            const chosen = Array.from(event.currentTarget.files ?? []);
            // Cleared so that the same file can be picked again after it failed.
            event.currentTarget.value = "";
            void pick(chosen);
          }}
        />
        <p className="hint" id="add-files-hint">
          PDF, JPG or PNG, up to {limits.maxFileMb} MB each, at most {limits.maxFiles} files.
        </p>
      </div>

      <div role="status" aria-live="polite" id="upload-status">
        {busy && <p className="muted">{reason}</p>}
      </div>

      {items.length > 0 && (
        <ul className="files" aria-label="Files being added">
          {items.map((item) => (
            <li key={item.key}>
              <Icon name={item.status === "failed" ? "alert" : "upload"} />
              <span className="name">
                {item.name}
                <span className="size">
                  {" "}
                  {item.status === "waiting" ? "Waiting" : item.status === "uploading" ? "Uploading" : "Not added"}
                </span>
                {item.message && (
                  <span role="alert" className="hint" style={{ display: "block" }}>
                    {item.message}
                  </span>
                )}
              </span>
              {item.status === "failed" && (
                <>
                  {!item.refused && (
                    <Button small variant="secondary" disabled={busy} onClick={() => void retry(item)}>
                      Try again
                    </Button>
                  )}
                  <Button small variant="quiet" disabled={busy} onClick={() => change(item.key, null)}>
                    Dismiss
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {children}

      <div className="actions">
        {reason ? (
          <>
            <Button disabled aria-disabled="true" aria-describedby={busy ? "upload-status" : "hand-in-reason"}>
              Check and hand in
            </Button>
            {!busy && (
              <p className="hint" id="hand-in-reason">
                {reason}
              </p>
            )}
          </>
        ) : (
          <ButtonLink href={handInHref}>Check and hand in</ButtonLink>
        )}
      </div>
    </>
  );
}
