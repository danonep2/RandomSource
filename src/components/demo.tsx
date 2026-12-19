"use client";

import { useState } from "react";

// Quatro "imagens" desenhadas em SVG para demonstrar a troca sem depender de arquivos.
const FRAMES = [
  { bg: "#ffc93c", art: <circle cx="160" cy="100" r="58" fill="#e4432f" /> },
  { bg: "#1f8a70", art: <path d="M40 160 120 50l50 70 30-38 80 78z" fill="#d7f25c" /> },
  { bg: "#f4a6c0", art: <path d="M70 60h70v80H70zM180 60h70v80h-70z" fill="#5b2a86" /> },
  { bg: "#2a3fd0", art: <path d="M0 120q40-60 80 0t80 0 80 0 80 0v80H0z" fill="#9be0ff" /> },
];

export function Demo() {
  const [index, setIndex] = useState(0);
  const frame = FRAMES[index];
  return (
    <div className="demo">
      <code>/maria/meus-gifs</code>
      <svg viewBox="0 0 320 200" role="img" aria-label={`Imagem de exemplo ${index + 1} de ${FRAMES.length}`}>
        <rect width="320" height="200" fill={frame.bg} />
        {frame.art}
      </svg>
      <button type="button" className="button secondary" onClick={() => setIndex((index + 1) % FRAMES.length)}>
        Consultar de novo
      </button>
    </div>
  );
}
