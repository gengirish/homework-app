import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";

/** The narrow, centred frame for pages without the menu: sign-in, passwords, errors. */
export function AuthFrame({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <main id="content" className="app-main">
      <div className="login-wrap">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="book" />
          </span>
          <span>Homework App</span>
        </div>
        {title && <h1 className="text-center">{title}</h1>}
        {children}
      </div>
    </main>
  );
}
