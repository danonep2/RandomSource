import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireEnv } from "./env.ts";

// Único ponto que conhece onde os arquivos ficam: um bucket privado do Supabase Storage.
const BUCKET = "images";

let client: SupabaseClient | undefined;

function bucket() {
  client ??= createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client.storage.from(BUCKET);
}

export async function putFile(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
  const { error } = await bucket().upload(key, bytes, { contentType });
  if (error) throw error;
}

/** Devolve o arquivo em fluxo, sem carregar tudo na memória do servidor. */
export async function getFile(key: string): Promise<ReadableStream> {
  const { data, error } = await bucket().download(key).asStream();
  if (error) throw error;
  return data;
}

export async function deleteFiles(keys: string[]): Promise<void> {
  // O Storage aceita no máximo 1000 arquivos por chamada.
  for (let i = 0; i < keys.length; i += 1000) {
    const { error } = await bucket().remove(keys.slice(i, i + 1000));
    if (error) throw error;
  }
}
