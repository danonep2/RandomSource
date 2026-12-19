import postgres from "postgres";
import { requireEnv } from "./env.ts";

function connect() {
  const url = requireEnv("DATABASE_URL");
  const local = ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
  return postgres(url, {
    ssl: local ? false : "require",
    // O pooler do Supabase em modo transação (porta 6543) não aceita prepared statements.
    prepare: false,
    idle_timeout: 20,
    // storage_key no banco vira storageKey no código.
    transform: postgres.camel,
  });
}

// Guardado em globalThis para sobreviver ao hot reload do modo dev.
const store = globalThis as typeof globalThis & { __sql?: ReturnType<typeof connect> };

/** Conecta só no primeiro uso, para o build não depender do banco. */
export const db = () => (store.__sql ??= connect());

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof postgres.PostgresError && error.code === "23505";
}
