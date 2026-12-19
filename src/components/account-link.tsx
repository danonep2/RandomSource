"use client";

import type { ReactNode } from "react";
import type { AccountMode } from "./account-dialog.tsx";

type Props = { mode: AccountMode; className?: string; children: ReactNode };

/** Abre a modal de conta sobre a página atual, sem esperar uma navegação. */
export function AccountLink({ mode, className, children }: Props) {
  const href = `?conta=${mode}`;
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        window.history.pushState(null, "", href);
      }}
    >
      {children}
    </a>
  );
}
