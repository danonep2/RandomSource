import { addImage, findGroup } from "@/lib/groups.ts";
import { MAX_IMAGE_BYTES } from "@/lib/rules.ts";
import { currentUser } from "@/lib/session.ts";

const fail = (status: number, error: string) => Response.json({ error }, { status });

// Recebe um arquivo por requisição, no corpo puro, com o nome em ?nome=
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await currentUser();
  if (!user) return fail(401, "Sua sessão expirou. Entre novamente.");
  const group = await findGroup(user.id, (await params).slug);
  if (!group) return fail(404, "Grupo não encontrado.");
  if (Number(request.headers.get("content-length") ?? Infinity) > MAX_IMAGE_BYTES) {
    return fail(413, "Passa do limite de 10 MB.");
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  const filename = new URL(request.url).searchParams.get("nome") || "imagem";
  if (!(await addImage(group.id, filename, bytes))) return fail(415, "Não é GIF, PNG, JPG ou WebP.");
  return Response.json({ ok: true }, { status: 201 });
}
