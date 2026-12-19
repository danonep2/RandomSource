import { addImage, findGroup } from "@/lib/groups.ts";
import { GROUP_FULL, MAX_IMAGE_BYTES, TOO_BIG } from "@/lib/rules.ts";
import { currentUser } from "@/lib/session.ts";

const fail = (status: number, error: string) => Response.json({ error }, { status });

// Recebe um arquivo por requisição, no corpo puro, com o nome em ?nome=
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await currentUser();
  if (!user) return fail(401, "Sua sessão expirou. Entre novamente.");
  const group = await findGroup(user.id, (await params).slug);
  if (!group) return fail(404, "Grupo não encontrado.");
  if (Number(request.headers.get("content-length") ?? Infinity) > MAX_IMAGE_BYTES) {
    return fail(413, TOO_BIG);
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  const filename = new URL(request.url).searchParams.get("nome") || "imagem";
  const result = await addImage(group.id, filename, bytes);
  if (result === "invalid") return fail(415, "Não é GIF, PNG, JPG ou WebP.");
  if (result === "full") return fail(409, GROUP_FULL);
  return Response.json({ ok: true }, { status: 201 });
}
