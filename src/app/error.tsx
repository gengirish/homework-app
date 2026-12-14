"use client";

import { AuthFrame } from "@/components/shell/auth-frame";
import { ErrorPanel } from "@/components/ui/error-panel";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <AuthFrame>
      <ErrorPanel error={error} retry={retry} />
    </AuthFrame>
  );
}
