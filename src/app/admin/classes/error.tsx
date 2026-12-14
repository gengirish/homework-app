"use client";

import { ErrorPanel } from "@/components/ui/error-panel";

export default function ClassesError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title="We could not load the classes" retry={retry} />;
}
