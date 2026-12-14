"use client";

import { ErrorPanel } from "@/components/ui/error-panel";

export default function NewHomeworkError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title="We could not load the form" retry={retry} />;
}
