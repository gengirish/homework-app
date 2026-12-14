"use client";

import { ErrorPanel } from "@/components/ui/error-panel";

export default function HomeworkError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title="We could not load your homework" retry={retry} />;
}
