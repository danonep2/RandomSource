import { randomUUID } from "node:crypto";
import { db, isUniqueViolation } from "./db.ts";
import { detectImageType, prepareImage } from "./images.ts";
import { MAX_IMAGES_PER_GROUP, slugify, type Mode } from "./rules.ts";
import { deleteFiles, getFile, openSigned, putFile, signFile } from "./storage.ts";

export type Group = { id: string; name: string; slug: string; mode: Mode };
export type GroupSummary = Group & { imageCount: number; coverId: string | null; coverAnimated: boolean | null };
export type Image = {
  id: string;
  storageKey: string;
  filename: string;
  contentType: string;
  size: number;
  animated: boolean;
  signedUrl: string | null;
};
export type GroupImage = Pick<Image, "id" | "filename" | "animated">;

const groupColumns = () => db()`g.id, g.name, g.slug, g.mode`;
const imageColumns = () => db()`i.id, i.storage_key, i.filename, i.content_type, i.size, i.animated, i.signed_url`;

/** A miniatura fica ao lado do original, com um nome que dá para deduzir. */
export const miniKey = (imageId: string) => `${imageId}.mini.webp`;
const filesOf = (image: Image) => [image.storageKey, miniKey(image.id)];

export async function createGroup(
  userId: string,
  rawName: string,
  mode: Mode,
): Promise<{ slug: string } | { error: string }> {
  const name = rawName.trim().slice(0, 60);
  const slug = slugify(name);
  if (!slug) return { error: "Dê um nome com pelo menos uma letra ou número." };
  try {
    await db()`INSERT INTO groups (user_id, name, slug, mode) VALUES (${userId}, ${name}, ${slug}, ${mode})`;
  } catch (error) {
    if (isUniqueViolation(error)) return { error: `Você já tem um grupo em /${slug}. Escolha outro nome.` };
    throw error;
  }
  return { slug };
}

export async function listGroups(userId: string): Promise<GroupSummary[]> {
  return db()<GroupSummary[]>`
    SELECT ${groupColumns()},
      (SELECT COUNT(*)::int FROM images WHERE group_id = g.id) AS image_count,
      cover.id AS cover_id, cover.animated AS cover_animated
    FROM groups g
    LEFT JOIN LATERAL (
      SELECT id, animated FROM images WHERE group_id = g.id ORDER BY position LIMIT 1
    ) cover ON true
    WHERE g.user_id = ${userId} ORDER BY g.created_at DESC`;
}

export async function findGroup(userId: string, slug: string): Promise<Group | null> {
  const [group] = await db()<Group[]>`
    SELECT ${groupColumns()} FROM groups g WHERE g.user_id = ${userId} AND g.slug = ${slug}`;
  return group ?? null;
}

/** Grupo e imagens em uma só consulta, para a página do grupo abrir mais rápido. */
export async function findGroupWithImages(
  userId: string,
  slug: string,
): Promise<(Group & { images: GroupImage[] }) | null> {
  const [group] = await db()<(Group & { images: GroupImage[] })[]>`
    SELECT ${groupColumns()},
      (SELECT COALESCE(json_agg(json_build_object('id', i.id, 'filename', i.filename, 'animated', i.animated) ORDER BY i.position), '[]')
       FROM images i WHERE i.group_id = g.id) AS images
    FROM groups g WHERE g.user_id = ${userId} AND g.slug = ${slug}`;
  return group ?? null;
}

export async function findPublicGroup(username: string, slug: string): Promise<Group | null> {
  const [group] = await db()<Group[]>`
    SELECT ${groupColumns()} FROM groups g JOIN users u ON u.id = g.user_id
    WHERE u.username = ${username.toLowerCase()} AND g.slug = ${slug.toLowerCase()}`;
  return group ?? null;
}

export async function setGroupMode(groupId: string, mode: Mode): Promise<void> {
  await db()`UPDATE groups SET mode = ${mode} WHERE id = ${groupId}`;
}

export async function deleteGroup(groupId: string): Promise<void> {
  const images = await listImages(groupId);
  await db()`DELETE FROM groups WHERE id = ${groupId}`; // as imagens saem em cascata
  await deleteFiles(images.flatMap(filesOf));
}

export async function listImages(groupId: string): Promise<Image[]> {
  return db()<Image[]>`SELECT ${imageColumns()} FROM images i WHERE i.group_id = ${groupId} ORDER BY i.position`;
}

export async function addImage(
  groupId: string,
  filename: string,
  bytes: Uint8Array,
): Promise<"ok" | "invalid" | "full"> {
  const detected = detectImageType(bytes);
  if (!detected) return "invalid";
  const file = await prepareImage(bytes, detected);

  const id = randomUUID();
  const key = `${id}.${file.contentType.split("/")[1]}`;
  const discard = () => deleteFiles([key, miniKey(id)]);
  let added: boolean;
  try {
    await Promise.all([
      putFile(key, file.bytes, file.contentType),
      file.mini && putFile(miniKey(id), file.mini, "image/webp"),
    ]);
    added = await db().begin(async (sql) => {
      // Trava o grupo para que envios simultâneos não disputem a mesma posição nem passem do limite.
      await sql`SELECT id FROM groups WHERE id = ${groupId} FOR UPDATE`;
      const [{ total }] = await sql<{ total: number }[]>`
        SELECT COUNT(*)::int AS total FROM images WHERE group_id = ${groupId}`;
      if (total >= MAX_IMAGES_PER_GROUP) return false;
      await sql`
        INSERT INTO images (id, group_id, storage_key, filename, content_type, size, animated, position)
        VALUES (${id}, ${groupId}, ${key}, ${filename.slice(0, 200)}, ${file.contentType},
          ${file.bytes.byteLength}, ${file.animated},
          (SELECT COALESCE(MAX(position), 0) + 1 FROM images WHERE group_id = ${groupId}))`;
      return true;
    });
  } catch (error) {
    await discard();
    throw error;
  }
  if (!added) await discard();
  return added ? "ok" : "full";
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Busca uma imagem apenas se ela pertencer ao usuário informado. */
export async function findOwnedImage(userId: string, imageId: string): Promise<Image | null> {
  if (!UUID.test(imageId)) return null; // vem da URL; o Postgres recusaria com erro
  const [image] = await db()<Image[]>`
    SELECT ${imageColumns()} FROM images i JOIN groups g ON g.id = i.group_id
    WHERE i.id = ${imageId} AND g.user_id = ${userId}`;
  return image ?? null;
}

export async function deleteImage(image: Image): Promise<void> {
  await db()`DELETE FROM images WHERE id = ${image.id}`;
  await deleteFiles(filesOf(image));
}

/**
 * Escolhe a próxima imagem do grupo e registra a escolha. Tudo acontece em uma
 * única consulta: é mais rápido e impede que pedidos simultâneos recebam a
 * mesma posição. Devolve null se o grupo não existir.
 */
export async function nextImage(username: string, slug: string): Promise<{ image: Image | null } | null> {
  const [row] = await db()<(Image | { id: null })[]>`
    WITH picked AS (
      UPDATE groups
      SET last_position = COALESCE(
        CASE mode
          -- A próxima depois da última entregue; no fim, volta para a primeira.
          WHEN 'sequential' THEN
            (SELECT MIN(position) FROM images WHERE group_id = groups.id AND position > groups.last_position)
          -- Qualquer uma, menos a última entregue, para nunca repetir em seguida.
          ELSE
            (SELECT position FROM images WHERE group_id = groups.id AND position <> groups.last_position
             ORDER BY random() LIMIT 1)
        END,
        (SELECT MIN(position) FROM images WHERE group_id = groups.id), 0)
      WHERE user_id = (SELECT id FROM users WHERE username = ${username.toLowerCase()})
        AND slug = ${slug.toLowerCase()}
      RETURNING id, last_position
    )
    SELECT ${imageColumns()} FROM picked p
    LEFT JOIN images i ON i.group_id = p.id AND i.position = p.last_position`;
  if (!row) return null;
  return { image: row.id === null ? null : row };
}

/**
 * Abre o arquivo por um endereço assinado que fica guardado no banco: repetir
 * o mesmo endereço é o que faz a CDN do Supabase responder rápido sempre.
 */
export async function readImage(image: Image): Promise<ReadableStream> {
  const stored = image.signedUrl && (await openSigned(image.signedUrl));
  if (stored) return stored;
  // Primeira entrega, ou o endereço venceu ou deixou de valer: assina outro.
  const url = await signFile(image.storageKey);
  const file = await openSigned(url);
  if (!file) throw new Error(`Arquivo ${image.storageKey} indisponível no Storage.`);
  await db()`UPDATE images SET signed_url = ${url} WHERE id = ${image.id} AND storage_key = ${image.storageKey}`;
  return file;
}

/** Miniatura parada para o painel; null se a imagem não tiver uma. */
export const readMini = (image: Image) => getFile(miniKey(image.id)).catch(() => null);
