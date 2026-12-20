"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createUser, verifyLogin } from "@/lib/accounts.ts";
import { createGroup, deleteGroup, deleteImage, findGroup, findOwnedImage, setGroupMode } from "@/lib/groups.ts";
import type { Mode } from "@/lib/rules.ts";
import { endSession, requireUser, startSession } from "@/lib/session.ts";

export type FormState = { error?: string };

const text = (form: FormData, field: string) => String(form.get(field) ?? "");
const toMode = (value: string): Mode => (value === "sequential" ? "sequential" : "random");

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const result = await createUser(text(form, "username"), text(form, "password"));
  if ("error" in result) return result;
  await startSession(result.id);
  redirect("/painel");
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const user = await verifyLogin(text(form, "username"), text(form, "password"));
  if (!user) return { error: "Usuário ou senha incorretos." };
  await startSession(user.id);
  redirect("/painel");
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/");
}

export async function newGroup(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const result = await createGroup(user.id, text(form, "name"), toMode(text(form, "mode")));
  if ("error" in result) return result;
  revalidatePath("/painel");
  redirect(`/painel/${result.slug}`);
}

export async function changeMode(slug: string, mode: Mode): Promise<void> {
  const user = await requireUser();
  const group = await findGroup(user.id, slug);
  if (group) await setGroupMode(group.id, toMode(mode));
  revalidatePath(`/painel/${slug}`);
}

export async function removeGroup(slug: string): Promise<void> {
  const user = await requireUser();
  const group = await findGroup(user.id, slug);
  if (group) await deleteGroup(group.id);
  revalidatePath("/painel");
  redirect("/painel");
}

export async function removeImage(slug: string, imageId: string): Promise<void> {
  const user = await requireUser();
  const image = await findOwnedImage(user.id, imageId);
  if (image) await deleteImage(image);
  revalidatePath(`/painel/${slug}`);
}
