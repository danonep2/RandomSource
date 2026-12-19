import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { currentUser } from "@/lib/session.ts";
import { signOut } from "./actions.ts";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata: Metadata = {
  title: "RandomSource: várias imagens em uma única URL",
  description: "Junte GIFs e imagens em um grupo e receba uma diferente a cada consulta da mesma URL.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="pt-BR" className={archivo.variable}>
      <body>
        <header className="topbar">
          <Link href={user ? "/painel" : "/"} className="brand">RandomSource</Link>
          <nav>
            {user ? (
              <>
                <span className="muted">{user.username}</span>
                <form action={signOut}><button className="link">Sair</button></form>
              </>
            ) : (
              <>
                <Link href="/entrar">Entrar</Link>
                <Link href="/cadastro" className="button small">Criar conta</Link>
              </>
            )}
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
