import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireEnv } from "./env.ts";

// Único ponto que conhece onde os arquivos ficam: um bucket privado do Supabase Storage.
const BUCKET = "images";
const YEAR = 365 * 24 * 60 * 60;

let client: SupabaseClient | undefined;

function bucket() {
  client ??= createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client.storage.from(BUCKET);
}

export async function putFile(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
  const { error } = await bucket().upload(key, bytes, {
    contentType,
    cacheControl: String(YEAR), // cada arquivo tem nome próprio e nunca muda
  });
  if (error) throw error;
}

/** Devolve o arquivo em fluxo, sem carregar tudo na memória do servidor. */
export async function getFile(key: string): Promise<ReadableStream> {
  const { data, error } = await bucket().download(key).asStream();
  if (error) throw error;
  return data;
}

/** Endereço assinado do arquivo, válido por um ano. Só o servidor o conhece. */
export async function signFile(key: string): Promise<string> {
  const { data, error } = await bucket().createSignedUrl(key, YEAR);
  if (error) throw error;
  return data.signedUrl;
}

/** Abre um endereço assinado; null se ele não valer mais. */
export async function openSigned(url: string): Promise<ReadableStream | null> {
  const response = await fetch(url, { cache: "no-store" });
  if (response.ok && response.body) return response.body;
  await response.body?.cancel();
  return null;
}

export async function deleteFiles(keys: string[]): Promise<void> {
  // O Storage aceita no máximo 1000 arquivos por chamada.
  for (let i = 0; i < keys.length; i += 1000) {
    const { error } = await bucket().remove(keys.slice(i, i + 1000));
    if (error) throw error;
  }
}
