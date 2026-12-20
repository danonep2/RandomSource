import { AccountLink } from "@/components/account-link.tsx";
import { Demo } from "@/components/demo.tsx";
import { EagerLink } from "@/components/eager-link.tsx";
import { siteOrigin } from "@/lib/origin.ts";
import { currentUser } from "@/lib/session.ts";

export default async function Home() {
  const user = await currentUser();
  return (
    <div className="hero">
      <div>
        <h1>Uma URL. Uma imagem diferente a cada consulta.</h1>
        <p className="lead">
          Junte seus GIFs e imagens em um grupo e use um único link onde quiser. A cada vez que ele é
          aberto, entregamos outra imagem, em sequência ou de forma aleatória.
        </p>
        {user ? (
          <EagerLink href="/painel" className="button">Abrir meus grupos</EagerLink>
        ) : (
          <AccountLink mode="cadastro" className="button">Criar conta</AccountLink>
        )}
      </div>
      <Demo host={new URL(await siteOrigin()).host} />
    </div>
  );
}
