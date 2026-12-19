"use client";

import { useActionState, useState } from "react";
import { newGroup } from "@/app/actions.ts";
import { slugify, type Mode } from "@/lib/rules.ts";
import { ModeOptions } from "./mode-options.tsx";

export function NewGroupForm({ prefix }: { prefix: string }) {
  const [state, formAction, pending] = useActionState(newGroup, {});
  const [name, setName] = useState("");
  const [mode, setMode] = useState<Mode>("random");
  return (
    <form action={formAction} className="stack">
      <label>
        Nome
        <input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
      </label>
      <p className="hint">URL: <code>{prefix}{slugify(name) || "nome-do-grupo"}</code></p>
      <ModeOptions value={mode} onChange={setMode} />
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <button className="button" disabled={pending}>Criar grupo</button>
    </form>
  );
}
