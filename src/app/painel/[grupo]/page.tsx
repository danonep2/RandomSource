import { notFound } from "next/navigation";
import { changeMode, removeGroup, removeImage } from "@/app/actions.ts";
import { ConfirmButton } from "@/components/confirm-button.tsx";
import { EagerLink } from "@/components/eager-link.tsx";
import { GroupUrl } from "@/components/group-url.tsx";
import { ModePicker } from "@/components/mode-picker.tsx";
import { Thumb } from "@/components/thumb.tsx";
import { Uploader } from "@/components/uploader.tsx";
import { findGroupWithImages } from "@/lib/groups.ts";
import { siteOrigin } from "@/lib/origin.ts";
import { MAX_IMAGES_PER_GROUP } from "@/lib/rules.ts";
import { requireUser } from "@/lib/session.ts";

export default async function GroupPage({ params }: { params: Promise<{ grupo: string }> }) {
  const user = await requireUser();
  const group = await findGroupWithImages(user.id, (await params).grupo);
  if (!group) notFound();
  const { images } = group;

  return (
    <>
      <EagerLink href="/painel" className="back">Seus grupos</EagerLink>
      <h1>{group.name}</h1>
      <GroupUrl url={`${await siteOrigin()}/${user.username}/${group.slug}`} hasImages={images.length > 0} />

      <section>
        <h2>Ordem de entrega</h2>
        <ModePicker value={group.mode} onChange={changeMode.bind(null, group.slug)} />
      </section>

      <section>
        <h2>Imagens ({images.length} de {MAX_IMAGES_PER_GROUP})</h2>
        <Uploader slug={group.slug} free={MAX_IMAGES_PER_GROUP - images.length} />
        <ol className="images">
          {images.map((image, index) => (
            <li key={image.id}>
              <Thumb id={image.id} alt={image.filename} animated={image.animated} lazy />
              <div>
                <span className="filename" title={image.filename}>{index + 1}. {image.filename}</span>
                <ConfirmButton
                  label="Excluir"
                  confirmLabel="Confirmar"
                  action={removeImage.bind(null, group.slug, image.id)}
                />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="danger">
        <h2>Excluir grupo</h2>
        <p className="muted">A URL para de funcionar e todas as imagens do grupo são apagadas.</p>
        <ConfirmButton
          label="Excluir grupo"
          confirmLabel="Confirmar exclusão"
          action={removeGroup.bind(null, group.slug)}
        />
      </section>
    </>
  );
}
