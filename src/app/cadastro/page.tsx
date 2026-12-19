import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/app/actions.ts";
import { AccountForm } from "@/components/account-form.tsx";
import { siteOrigin } from "@/lib/origin.ts";
import { currentUser } from "@/lib/session.ts";

export default async function SignUpPage() {
  if (await currentUser()) redirect("/painel");
  return (
    <div className="narrow">
      <h1>Criar conta</h1>
      <AccountForm action={signUp} submit="Criar conta" origin={await siteOrigin()} />
      <p className="muted">Já tem conta? <Link href="/entrar">Entrar</Link></p>
    </div>
  );
}
