import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DATA_DIR } from "./db.ts";

// Único ponto que conhece onde os arquivos ficam. Para migrar para o
// Vercel Blob/S3, basta reimplementar estas três funções.
const root = path.join(/*turbopackIgnore: true*/ DATA_DIR, "uploads");
const locate = (key: string) => path.join(/*turbopackIgnore: true*/ root, key);

export async function putFile(key: string, bytes: Uint8Array): Promise<void> {
  await mkdir(root, { recursive: true });
  await writeFile(locate(key), bytes);
}

export async function getFile(key: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await readFile(locate(key)));
}

export async function deleteFile(key: string): Promise<void> {
  await rm(locate(key), { force: true });
}
