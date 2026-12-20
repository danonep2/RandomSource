import postgres from "postgres";
import { requireEnv } from "./env.ts";

function connect() {
  const url = requireEnv("DATABASE_URL");
  const local = ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
  return postgres(url, {
    ssl: local ? false : "require",
    // O pooler do Supabase (porta 6543) trava se uma conexão recebe uma consulta antes de responder a anterior.
    max_pipeline: 1,
    // Com a consulta já preparada, cada uma custa uma ida ao banco em vez de duas.
    prepare: true,
    // Abrir conexão custa centenas de ms; mantém aberta entre um clique e outro.
    idle_timeout: 10 * 60,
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
