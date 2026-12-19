"use client";

import { useState, useTransition } from "react";

type Props = { label: string; confirmLabel: string; action: () => Promise<void> };

/** Pede um segundo clique antes de executar; sair do botão cancela. */
export function ConfirmButton({ label, confirmLabel, action }: Props) {
  const [armed, setArmed] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={armed ? "delete armed" : "delete"}
      disabled={pending}
      onBlur={() => setArmed(false)}
      onClick={() => (armed ? startTransition(action) : setArmed(true))}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}
