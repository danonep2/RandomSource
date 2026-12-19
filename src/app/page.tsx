import Link from "next/link";
import { Demo } from "@/components/demo.tsx";
import { Ocean } from "@/components/ocean.tsx";
import { siteOrigin } from "@/lib/origin.ts";
import { currentUser } from "@/lib/session.ts";

export default async function Home() {
  const user = await currentUser();
  return (
    <div className="hero">
      <Ocean />
      <div>
        <h1>Uma URL. Uma imagem diferente a cada consulta.</h1>
        <p className="lead">
          Junte seus GIFs e imagens em um grupo e use um único link onde quiser. A cada vez que ele é
          aberto, entregamos outra imagem, em sequência ou de forma aleatória.
        </p>
        <Link href={user ? "/painel" : "/cadastro"} className="button">
          {user ? "Abrir meus grupos" : "Criar conta"}
        </Link>
      </div>
      <Demo host={new URL(await siteOrigin()).host} />
    </div>
  );
}
