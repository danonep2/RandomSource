import Link from "next/link";

export default function NotFound() {
  return (
    <div className="narrow">
      <h1>Página não encontrada</h1>
      <p className="muted">Confira o endereço. Links de grupo têm o formato /usuário/grupo.</p>
      <Link href="/" className="button">Ir para o início</Link>
    </div>
  );
}
