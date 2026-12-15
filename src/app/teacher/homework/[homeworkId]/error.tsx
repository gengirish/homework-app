"use client";

import { ErrorPanel } from "@/components/ui/error-panel";

export default function OneHomeworkError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title="We could not load this homework" retry={retry} />;
}
