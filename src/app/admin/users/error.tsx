"use client";

import { ErrorPanel } from "@/components/ui/error-panel";

export default function UsersError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title="We could not load the users" retry={retry} />;
}
