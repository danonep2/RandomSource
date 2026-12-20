import { randomUUID } from "node:crypto";
import { db, isUniqueViolation } from "./db.ts";
import { MAX_IMAGES_PER_GROUP, slugify, type Mode } from "./rules.ts";
import { deleteFiles, getFile, putFile } from "./storage.ts";

export type Group = { id: string; name: string; slug: string; mode: Mode };
export type GroupSummary = Group & { imageCount: number; coverId: string | null };
export type Image = { id: string; storageKey: string; filename: string; contentType: string; size: number };

const groupColumns = () => db()`g.id, g.name, g.slug, g.mode`;
const imageColumns = () => db()`i.id, i.storage_key, i.filename, i.content_type, i.size`;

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
      (SELECT id FROM images WHERE group_id = g.id ORDER BY position LIMIT 1) AS cover_id
    FROM groups g WHERE g.user_id = ${userId} ORDER BY g.created_at DESC`;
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
): Promise<(Group & { images: Pick<Image, "id" | "filename">[] }) | null> {
  const [group] = await db()<(Group & { images: Pick<Image, "id" | "filename">[] })[]>`
    SELECT ${groupColumns()},
      (SELECT COALESCE(json_agg(json_build_object('id', i.id, 'filename', i.filename) ORDER BY i.position), '[]')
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
  await deleteFiles(images.map((image) => image.storageKey));
}

export async function listImages(groupId: string): Promise<Image[]> {
  return db()<Image[]>`SELECT ${imageColumns()} FROM images i WHERE i.group_id = ${groupId} ORDER BY i.position`;
}

/** Identifica o formato pelos bytes do arquivo, sem confiar na extensão. */
export function detectImageType(bytes: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "image/gif";
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function addImage(
  groupId: string,
  filename: string,
  bytes: Uint8Array,
): Promise<"ok" | "invalid" | "full"> {
  const contentType = detectImageType(bytes);
  if (!contentType) return "invalid";

  const id = randomUUID();
  const key = `${id}.${contentType.split("/")[1]}`;
  await putFile(key, bytes, contentType);
  let added: boolean;
  try {
    added = await db().begin(async (sql) => {
      // Trava o grupo para que envios simultâneos não disputem a mesma posição nem passem do limite.
      await sql`SELECT id FROM groups WHERE id = ${groupId} FOR UPDATE`;
      const [{ total }] = await sql<{ total: number }[]>`
        SELECT COUNT(*)::int AS total FROM images WHERE group_id = ${groupId}`;
      if (total >= MAX_IMAGES_PER_GROUP) return false;
      await sql`
        INSERT INTO images (id, group_id, storage_key, filename, content_type, size, position)
        VALUES (${id}, ${groupId}, ${key}, ${filename.slice(0, 200)}, ${contentType}, ${bytes.byteLength},
          (SELECT COALESCE(MAX(position), 0) + 1 FROM images WHERE group_id = ${groupId}))`;
      return true;
    });
  } catch (error) {
    await deleteFiles([key]);
    throw error;
  }
  if (!added) await deleteFiles([key]);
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
  await deleteFiles([image.storageKey]);
}

/**
 * Escolhe a próxima imagem do grupo e registra a escolha. Tudo acontece em um
 * único UPDATE para que consultas simultâneas não recebam a mesma posição.
 */
export async function nextImage(group: Group): Promise<Image | null> {
  const sql = db();
  const next =
    group.mode === "sequential"
      ? // A próxima depois da última entregue; no fim, volta para a primeira.
        sql`SELECT MIN(position) FROM images WHERE group_id = groups.id AND position > groups.last_position`
      : // Qualquer uma, menos a última entregue, para nunca repetir em seguida.
        sql`SELECT position FROM images WHERE group_id = groups.id AND position <> groups.last_position
            ORDER BY random() LIMIT 1`;
  const [image] = await sql<Image[]>`
    WITH picked AS (
      UPDATE groups
      SET last_position = COALESCE((${next}), (SELECT MIN(position) FROM images WHERE group_id = groups.id), 0)
      WHERE id = ${group.id}
      RETURNING id, last_position
    )
    SELECT ${imageColumns()} FROM picked p
    JOIN images i ON i.group_id = p.id AND i.position = p.last_position`;
  return image ?? null;
}

export const readImage = (image: Image) => getFile(image.storageKey);
