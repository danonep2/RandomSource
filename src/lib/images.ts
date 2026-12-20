import sharp, { type Sharp } from "sharp";

export type Prepared = { bytes: Uint8Array; contentType: string; animated: boolean; mini: Uint8Array | null };

// Arquivos pequenos podem descompactar em imagens enormes; acima disso, não processa.
const OPTIONS = { limitInputPixels: 50_000_000 };

/** Identifica o formato pelos bytes do arquivo, sem confiar na extensão. */
export function detectImageType(bytes: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "image/gif";
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** PNG animado: o sharp só enxerga o primeiro quadro, então é preciso procurar o bloco acTL. */
function isAnimatedPng(bytes: Uint8Array): boolean {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const control = buffer.indexOf("acTL");
  return control > 0 && control < buffer.indexOf("IDAT");
}

/** Devolve null se a imagem não puder ser processada; nesse caso vale o original. */
const render = (image: Sharp): Promise<Uint8Array | null> => image.toBuffer().catch(() => null);

/**
 * Prepara um envio: PNG e JPG parados viram WebP, se ficarem menores, e toda
 * imagem ganha uma miniatura parada. GIFs e outras animações não são alterados.
 */
export async function prepareImage(bytes: Uint8Array, contentType: string): Promise<Prepared> {
  const metadata = await sharp(bytes, OPTIONS).metadata().catch(() => null);
  const animated = (metadata?.pages ?? 1) > 1 || (contentType === "image/png" && isAnimatedPng(bytes));
  // autoOrient aplica a rotação da câmera, que se perde junto com os metadados.
  const mini = await render(
    sharp(bytes, OPTIONS).autoOrient().resize(480, 360, { fit: "cover", withoutEnlargement: true }).webp({ quality: 75 }),
  );
  if (!animated && (contentType === "image/png" || contentType === "image/jpeg")) {
    const webp = await render(sharp(bytes, OPTIONS).autoOrient().webp({ quality: 80 }));
    if (webp && webp.byteLength < bytes.byteLength) return { bytes: webp, contentType: "image/webp", animated, mini };
  }
  return { bytes, contentType, animated, mini };
}
