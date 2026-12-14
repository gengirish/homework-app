import { Badge } from "@/components/ui/feedback";

import { statusLabel, statusLook } from "../labels";

export function StatusBadge({ status }: { status: keyof typeof statusLabel }) {
  const look = statusLook[status];
  return (
    <Badge tone={look.tone} icon={look.icon}>
      {statusLabel[status]}
    </Badge>
  );
}
