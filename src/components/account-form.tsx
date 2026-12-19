"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions.ts";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  /** Presente só no cadastro: mostra como ficará a URL do usuário. */
  origin?: string;
  username: string;
  onUsernameChange: (username: string) => void;
};

export function AccountForm({ action, submit, origin, username, onUsernameChange }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="stack">
      <label>
        Usuário
        <input
          name="username"
          value={username}
          onChange={(e) => onUsernameChange(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
      </label>
      {origin && (
        <p className="hint">
          Seus links vão começar com <code>{origin}/{username.trim().toLowerCase() || "usuario"}/</code>
        </p>
      )}
      <label>
        Senha
        <input
          name="password"
          type="password"
          autoComplete={origin ? "new-password" : "current-password"}
          minLength={origin ? 8 : undefined}
          required
        />
      </label>
      {origin && <p className="hint">Pelo menos 8 caracteres.</p>}
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <button className="button" disabled={pending}>{submit}</button>
    </form>
  );
}
