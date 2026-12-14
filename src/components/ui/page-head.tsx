import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "./icon";

/** The one `<h1>` of a page, with an optional way back and main button. */
export function PageHead({
  title,
  intro,
  back,
  actions,
}: {
  title: string;
  intro?: string;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className="page-head">
      {back && (
        <Link className="crumb" href={back.href}>
          <Icon name="back" />
          {back.label}
        </Link>
      )}
      <div className="row between">
        <h1>{title}</h1>
        {actions && <div className="row">{actions}</div>}
      </div>
      {intro && <p className="muted">{intro}</p>}
    </div>
  );
}
