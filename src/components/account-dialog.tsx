"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signIn, signUp } from "@/app/actions.ts";
import { AccountForm } from "./account-form.tsx";

const MODES = {
  entrar: { label: "Entrar", action: signIn },
  cadastro: { label: "Criar conta", action: signUp },
};

export type AccountMode = keyof typeof MODES;

/**
 * Login e cadastro em uma só modal. Ela abre com ?conta=entrar ou
 * ?conta=cadastro, então funciona por link e o botão Voltar a fecha.
 */
export function AccountDialog({ origin }: { origin: string }) {
  const param = useSearchParams().get("conta");
  const mode = param === "entrar" || param === "cadastro" ? param : null;
  const open = mode !== null;
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  // Fica aqui para não se perder ao alternar entre entrar e criar conta.
  const [username, setUsername] = useState("");

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLInputElement>("input[name=username]")?.focus();
    } else if (!open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="account"
      aria-label="Sua conta"
      onClose={() => open && window.history.replaceState(null, "", pathname)}
      onMouseDown={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      {mode && (
        <div className="account-body">
          <div className="account-top">
            <div className="switch" role="group" aria-label="Entrar ou criar conta">
              {(Object.keys(MODES) as AccountMode[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={option === mode}
                  onClick={() => window.history.replaceState(null, "", `?conta=${option}`)}
                >
                  {MODES[option].label}
                </button>
              ))}
            </div>
            <button type="button" className="close" aria-label="Fechar" onClick={() => ref.current!.close()}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <AccountForm
            key={mode}
            action={MODES[mode].action}
            submit={MODES[mode].label}
            origin={mode === "cadastro" ? origin : undefined}
            username={username}
            onUsernameChange={setUsername}
          />
        </div>
      )}
    </dialog>
  );
}
