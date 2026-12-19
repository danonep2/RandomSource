import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSession, deleteSession, findSessionUser, SESSION_MS, type User } from "./accounts.ts";

const COOKIE = "session";

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? findSessionUser(token) : null;
});

export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect("/?conta=entrar");
}

export async function startSession(userId: string): Promise<void> {
  (await cookies()).set(COOKIE, await createSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await deleteSession(token);
  jar.delete(COOKIE);
}
