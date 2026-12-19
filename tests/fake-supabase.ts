import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const MIGRATIONS = new URL("../supabase/migrations/", import.meta.url);

/** Postgres em memória com as migrações reais e uma imitação mínima do Storage. */
export async function startFakeSupabase() {
  const pg = await PGlite.create();
  // No Supabase essa tabela já existe.
  await pg.exec(`CREATE SCHEMA storage; CREATE TABLE storage.buckets (
    id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[])`);
  for (const file of readdirSync(MIGRATIONS).sort()) await pg.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  const database = new PGLiteSocketServer({ db: pg, host: "127.0.0.1", port: 0 });
  const listening = new Promise<number>((resolve) =>
    database.addEventListener("listening", (event) => resolve((event as CustomEvent<{ port: number }>).detail.port)),
  );
  await database.start();

  const files = new Map<string, Buffer>();
  const storage = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const key = request.url!.split("/").at(-1)!;
    if (request.method === "POST") files.set(key, body);
    if (request.method === "DELETE") for (const name of JSON.parse(body.toString()).prefixes) files.delete(name);
    if (request.method === "GET") response.end(files.get(key));
    else response.setHeader("Content-Type", "application/json").end("[]");
  });
  await new Promise<void>((resolve) => storage.listen(0, "127.0.0.1", resolve));

  return {
    files,
    env: {
      // O PGlite atende uma conexão por vez.
      DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${await listening}/postgres?max=1`,
      SUPABASE_URL: `http://127.0.0.1:${(storage.address() as AddressInfo).port}`,
      SUPABASE_SECRET_KEY: "sb_secret_teste",
    },
    async stop() {
      storage.closeAllConnections();
      storage.close();
      await database.stop();
      await pg.close();
    },
  };
}
