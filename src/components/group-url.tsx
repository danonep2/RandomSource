"use client";

import { useState } from "react";

export function GroupUrl({ url, hasImages }: { url: string; hasImages: boolean }) {
  const [copied, setCopied] = useState(false);
  const [request, setRequest] = useState(0);

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="url-box">
      <div className="url-row">
        <code>{url}</code>
        <button type="button" className="button" onClick={copy}>{copied ? "Copiada" : "Copiar URL"}</button>
      </div>
      {hasImages ? (
        <div className="try">
          {/* O parâmetro só impede o navegador de reaproveitar a imagem já carregada. */}
          {request > 0 && <img src={`${url}?teste=${request}`} alt="Imagem entregue na última consulta" />}
          <div>
            <button type="button" className="button secondary" onClick={() => setRequest(Date.now())}>
              {request ? "Consultar de novo" : "Testar a URL"}
            </button>
            <p className="hint">O teste é uma consulta de verdade, então também avança a sequência.</p>
          </div>
        </div>
      ) : (
        <p className="hint">Envie a primeira imagem para a URL começar a responder.</p>
      )}
    </section>
  );
}
