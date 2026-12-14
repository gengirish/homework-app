"use client";

import { AuthFrame } from "@/components/shell/auth-frame";
import { ErrorPanel } from "@/components/ui/error-panel";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <AuthFrame>
      <ErrorPanel retry={retry} />
    </AuthFrame>
  );
}
