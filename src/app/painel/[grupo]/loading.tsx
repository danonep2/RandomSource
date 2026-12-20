import { Bone } from "@/components/bone.tsx";
import { EagerLink } from "@/components/eager-link.tsx";

// Mesma estrutura de page.tsx, para o conteúdo entrar sem mover a tela.
export default function GroupLoading() {
  return (
    <>
      <span className="sr-only" role="status">Carregando o grupo</span>
      <EagerLink href="/painel" className="back">Seus grupos</EagerLink>
      <Bone width={240} height={36} margin="0 0 20px" />
      <section className="url-box">
        <div className="url-row">
          <Bone width={420} height={24} />
          <Bone width={125} height={46} radius={8} />
        </div>
        <div className="try">
          <div>
            <Bone width={144} height={46} radius={8} />
            <Bone width={400} height={17} margin="2px 0" />
          </div>
        </div>
      </section>

      <section>
        <h2>Ordem de entrega</h2>
        <div className="modes">
          <Bone height={71} radius={8} />
          <Bone height={71} radius={8} />
        </div>
      </section>

      <section>
        <h2>Imagens</h2>
        <Bone height={120} radius={12} />
        <div className="images">
          {[0, 1, 2, 3].map((item) => (
            <div key={item}>
              <div className="image-bone"><Bone height="100%" /></div>
              <Bone width="70%" height={15} margin="9px 0 3px" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
