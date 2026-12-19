import { findPublicGroup, nextImage, readImage } from "@/lib/groups.ts";

type Context = { params: Promise<{ usuario: string; grupo: string }> };

// Sem cache em lugar nenhum: cada consulta precisa chegar até aqui.
const HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  "Access-Control-Allow-Origin": "*",
  "X-Content-Type-Options": "nosniff",
};

const notFound = (message: string) => new Response(message, { status: 404, headers: HEADERS });

export async function GET(_: Request, { params }: Context) {
  const { usuario, grupo } = await params;
  const group = await findPublicGroup(usuario, grupo);
  if (!group) return notFound("Grupo não encontrado.");
  const image = await nextImage(group);
  if (!image) return notFound("Este grupo ainda não tem imagens.");
  return new Response(await readImage(image), {
    headers: { ...HEADERS, "Content-Type": image.contentType },
  });
}

// Definido à parte para que uma checagem HEAD não avance a sequência.
export async function HEAD(_: Request, { params }: Context) {
  const { usuario, grupo } = await params;
  const group = await findPublicGroup(usuario, grupo);
  return new Response(null, { status: group ? 200 : 404, headers: HEADERS });
}
