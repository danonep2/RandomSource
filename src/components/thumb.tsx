"use client";

import { useState } from "react";

type Props = { id: string; alt: string; animated: boolean; lazy?: boolean };

/** Miniatura leve e parada. Se a imagem for animada, o cursor ou o toque mostra o original em movimento. */
export function Thumb({ id, alt, animated, lazy }: Props) {
  const [playing, setPlaying] = useState(false);
  return (
    <span
      className="thumb"
      onPointerEnter={() => animated && setPlaying(true)}
      onPointerLeave={() => setPlaying(false)}
    >
      <img src={`/api/images/${id}?mini`} alt={alt} loading={lazy ? "lazy" : undefined} />
      {/* Por cima da miniatura, que continua visível até o original carregar. */}
      {playing && <img src={`/api/images/${id}`} alt="" />}
      {animated && !playing && <small>GIF</small>}
    </span>
  );
}
