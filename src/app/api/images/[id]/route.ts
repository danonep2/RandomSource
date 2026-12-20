import { findOwnedImage, readImage, readMini } from "@/lib/groups.ts";
import { currentUser } from "@/lib/session.ts";

// Imagem específica para o painel, só para o dono. Com ?mini, entrega a miniatura.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  const image = user && (await findOwnedImage(user.id, (await params).id));
  if (!image) return new Response(null, { status: 404 });
  const mini = new URL(request.url).searchParams.has("mini") ? await readMini(image) : null;
  return new Response(mini ?? (await readImage(image)), {
    headers: {
      "Content-Type": mini ? "image/webp" : image.contentType,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
