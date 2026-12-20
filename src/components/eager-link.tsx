"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

type Props = { href: string; className?: string; children: ReactNode };

/**
 * Busca a página inteira assim que o cursor, o foco ou o toque chega ao link.
 * No clique ela costuma estar pronta; se não estiver, aparece o skeleton.
 */
export function EagerLink({ href, className, children }: Props) {
  const [eager, setEager] = useState(false);
  const prepare = () => setEager(true);
  return (
    <Link
      href={href}
      className={className}
      prefetch={eager ? true : null}
      onMouseEnter={prepare}
      onFocus={prepare}
      onTouchStart={prepare}
    >
      {children}
    </Link>
  );
}
