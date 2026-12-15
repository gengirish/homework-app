import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";

import { APP_NAME } from "./app-name";

/** The narrow, centred frame for pages without the menu: sign-in, a paused account, errors. */
export function AuthFrame({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <main id="content" className="app-main">
      <div className="login-wrap">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="chat" />
          </span>
          <span>{APP_NAME}</span>
        </div>
        {title && <h1 className="text-center">{title}</h1>}
        {children}
      </div>
    </main>
  );
}
