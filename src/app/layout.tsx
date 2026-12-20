import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { AccountDialog } from "@/components/account-dialog.tsx";
import { AccountLink } from "@/components/account-link.tsx";
import { EagerLink } from "@/components/eager-link.tsx";
import { Ocean } from "@/components/ocean.tsx";
import { siteOrigin } from "@/lib/origin.ts";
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
        <Ocean />
        <header className="topbar">
          <EagerLink href={user ? "/painel" : "/"} className="brand">RandomSource</EagerLink>
          <nav>
            {user ? (
              <>
                <span className="muted">{user.username}</span>
                <form action={signOut}><button className="link">Sair</button></form>
              </>
            ) : (
              <>
                <AccountLink mode="entrar">Entrar</AccountLink>
                <AccountLink mode="cadastro" className="button small">Criar conta</AccountLink>
              </>
            )}
          </nav>
        </header>
        <main>{children}</main>
        {!user && (
          <Suspense>
            <AccountDialog origin={await siteOrigin()} />
          </Suspense>
        )}
      </body>
    </html>
  );
}
