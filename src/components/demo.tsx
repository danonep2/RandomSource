"use client";

import { useEffect, useState } from "react";
import { ARTS, USERS } from "./demo-examples.ts";

const INTERVAL_MS = 3000;

/** Sorteia um índice diferente do atual, como a entrega aleatória dos grupos. */
function another(length: number, current: number): number {
  return (current + 1 + Math.floor(Math.random() * (length - 1))) % length;
}

type Example = { user: number; art: number; group: number };

const next = (now: Example): Example => {
  const art = another(ARTS.length, now.art);
  return {
    user: another(USERS.length, now.user),
    art,
    group: Math.floor(Math.random() * ARTS[art].groups.length),
  };
};

export function Demo({ host }: { host: string }) {
  // Começa fixo para o HTML do servidor e o do navegador serem iguais.
  const [example, setExample] = useState<Example>({ user: 0, art: 0, group: 0 });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Depender de "example" reinicia a contagem quando a pessoa clica no botão.
    const timer = setTimeout(() => setExample(next), INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [example, paused]);

  const { label, groups, art } = ARTS[example.art];
  return (
    <div className="demo" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
      <div className="browser">
        <div className="browser-bar">
          <span className="dots" aria-hidden="true"><i /><i /><i /></span>
          <code className="address">
            <span className="host">{host}</span>
            <span>/{USERS[example.user]}/{groups[example.group]}</span>
          </code>
          <button type="button" className="reload" aria-label="Recarregar exemplo" onClick={() => setExample(next)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5"
                fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
        <pre role="img" aria-label={`Arte ASCII de exemplo: ${label}`}>{art.slice(1, -1)}</pre>
      </div>
    </div>
  );
}
