import { Bone } from "@/components/bone.tsx";

// Mesma estrutura de page.tsx, para o conteúdo entrar sem mover a tela.
export default function DashboardLoading() {
  return (
    <div className="dashboard" aria-busy="true">
      <span className="sr-only" role="status">Carregando seus grupos</span>
      <section>
        <h1>Seus grupos</h1>
        <ul className="groups" aria-hidden="true">
          {[150, 190, 120].map((width) => (
            <li key={width}>
              <a>
                <Bone width={96} height={68} />
                <span className="group-text">
                  <Bone width={width} height={17} margin="3px 0 4px" />
                  <Bone width={width + 40} height={14} margin="3px 0 4px" />
                  <Bone width={130} height={14} margin="3px 0 4px" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Novo grupo</h2>
        <div className="stack">
          <Bone height={76} radius={8} />
          <Bone width="80%" height={38} />
          <div className="modes">
            <Bone height={92} radius={8} />
            <Bone height={92} radius={8} />
          </div>
          <Bone width={122} height={46} margin="4px 0 0" radius={8} />
        </div>
      </section>
    </div>
  );
}
