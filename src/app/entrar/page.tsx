import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/app/actions.ts";
import { AccountForm } from "@/components/account-form.tsx";
import { currentUser } from "@/lib/session.ts";

export default async function SignInPage() {
  if (await currentUser()) redirect("/painel");
  return (
    <div className="narrow">
      <h1>Entrar</h1>
      <AccountForm action={signIn} submit="Entrar" />
      <p className="muted">Ainda não tem conta? <Link href="/cadastro">Criar conta</Link></p>
    </div>
  );
}
