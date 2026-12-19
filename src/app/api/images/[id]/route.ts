import { findOwnedImage, readImage } from "@/lib/groups.ts";
import { currentUser } from "@/lib/session.ts";

// Miniaturas do painel: imagem específica, só para o dono.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  const image = user && (await findOwnedImage(user.id, (await params).id));
  if (!image) return new Response(null, { status: 404 });
  return new Response(await readImage(image), {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
