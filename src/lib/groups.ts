import { randomUUID } from "node:crypto";
import type { Row } from "@libsql/client";
import { db, isUniqueViolation } from "./db.ts";
import { slugify, type Mode } from "./rules.ts";
import { deleteFile, getFile, putFile } from "./storage.ts";

export type Group = { id: string; name: string; slug: string; mode: Mode };
export type GroupSummary = Group & { imageCount: number; coverId: string | null };
export type Image = { id: string; storageKey: string; filename: string; contentType: string; size: number };

const toGroup = (r: Row): Group => ({
  id: String(r.id),
  name: String(r.name),
  slug: String(r.slug),
  mode: r.mode as Mode,
});

const toImage = (r: Row): Image => ({
  id: String(r.id),
  storageKey: String(r.storage_key),
  filename: String(r.filename),
  contentType: String(r.content_type),
  size: Number(r.size),
});

export async function createGroup(
  userId: string,
  rawName: string,
  mode: Mode,
): Promise<{ slug: string } | { error: string }> {
  const name = rawName.trim().slice(0, 60);
  const slug = slugify(name);
  if (!slug) return { error: "Dê um nome com pelo menos uma letra ou número." };
  try {
    await (await db()).execute({
      sql: "INSERT INTO groups (id, user_id, name, slug, mode, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      args: [randomUUID(), userId, name, slug, mode, Date.now()],
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { error: `Você já tem um grupo em /${slug}. Escolha outro nome.` };
    throw error;
  }
  return { slug };
}

export async function listGroups(userId: string): Promise<GroupSummary[]> {
  const { rows } = await (await db()).execute({
    sql: `SELECT g.*,
            (SELECT COUNT(*) FROM images WHERE group_id = g.id) AS image_count,
            (SELECT id FROM images WHERE group_id = g.id ORDER BY position LIMIT 1) AS cover_id
          FROM groups g WHERE g.user_id = ? ORDER BY g.created_at DESC`,
    args: [userId],
  });
  return rows.map((r) => ({
    ...toGroup(r),
    imageCount: Number(r.image_count),
    coverId: r.cover_id === null ? null : String(r.cover_id),
  }));
}

export async function findGroup(userId: string, slug: string): Promise<Group | null> {
  const { rows } = await (await db()).execute({
    sql: "SELECT * FROM groups WHERE user_id = ? AND slug = ?",
    args: [userId, slug],
  });
  return rows[0] ? toGroup(rows[0]) : null;
}

export async function findPublicGroup(username: string, slug: string): Promise<Group | null> {
  const { rows } = await (await db()).execute({
    sql: `SELECT g.* FROM groups g JOIN users u ON u.id = g.user_id
          WHERE u.username = ? AND g.slug = ?`,
    args: [username.toLowerCase(), slug.toLowerCase()],
  });
  return rows[0] ? toGroup(rows[0]) : null;
}

export async function setGroupMode(groupId: string, mode: Mode): Promise<void> {
  await (await db()).execute({ sql: "UPDATE groups SET mode = ? WHERE id = ?", args: [mode, groupId] });
}

export async function deleteGroup(groupId: string): Promise<void> {
  const images = await listImages(groupId);
  await (await db()).batch(
    [
      { sql: "DELETE FROM images WHERE group_id = ?", args: [groupId] },
      { sql: "DELETE FROM groups WHERE id = ?", args: [groupId] },
    ],
    "write",
  );
  await Promise.all(images.map((image) => deleteFile(image.storageKey)));
}

export async function listImages(groupId: string): Promise<Image[]> {
  const { rows } = await (await db()).execute({
    sql: "SELECT * FROM images WHERE group_id = ? ORDER BY position",
    args: [groupId],
  });
  return rows.map(toImage);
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

export async function addImage(groupId: string, filename: string, bytes: Uint8Array): Promise<boolean> {
  const contentType = detectImageType(bytes);
  if (!contentType) return false;

  const id = randomUUID();
  const key = `${id}.${contentType.split("/")[1]}`;
  await putFile(key, bytes);
  try {
    await (await db()).execute({
      sql: `INSERT INTO images (id, group_id, storage_key, filename, content_type, size, position, created_at)
            VALUES (?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM images WHERE group_id = ?), ?)`,
      args: [id, groupId, key, filename.slice(0, 200), contentType, bytes.byteLength, groupId, Date.now()],
    });
  } catch (error) {
    await deleteFile(key);
    throw error;
  }
  return true;
}

/** Busca uma imagem apenas se ela pertencer ao usuário informado. */
export async function findOwnedImage(userId: string, imageId: string): Promise<Image | null> {
  const { rows } = await (await db()).execute({
    sql: `SELECT i.* FROM images i JOIN groups g ON g.id = i.group_id
          WHERE i.id = ? AND g.user_id = ?`,
    args: [imageId, userId],
  });
  return rows[0] ? toImage(rows[0]) : null;
}

export async function deleteImage(image: Image): Promise<void> {
  await (await db()).execute({ sql: "DELETE FROM images WHERE id = ?", args: [image.id] });
  await deleteFile(image.storageKey);
}

const FIRST = "(SELECT MIN(position) FROM images WHERE group_id = groups.id)";
const NEXT: Record<Mode, string> = {
  // A próxima depois da última entregue; no fim, volta para a primeira.
  sequential: `(SELECT MIN(position) FROM images
                WHERE group_id = groups.id AND position > groups.last_position)`,
  // Qualquer uma, menos a última entregue, para nunca repetir em seguida.
  random: `(SELECT position FROM images
            WHERE group_id = groups.id AND position <> groups.last_position
            ORDER BY RANDOM() LIMIT 1)`,
};

/**
 * Escolhe a próxima imagem do grupo e registra a escolha. Tudo acontece em um
 * único UPDATE para que consultas simultâneas não recebam a mesma posição.
 */
export async function nextImage(group: Group): Promise<Image | null> {
  const client = await db();
  const updated = await client.execute({
    sql: `UPDATE groups SET last_position = COALESCE(${NEXT[group.mode]}, ${FIRST}, 0)
          WHERE id = ? RETURNING last_position`,
    args: [group.id],
  });
  const position = updated.rows[0]?.last_position;
  if (!position) return null;
  const { rows } = await client.execute({
    sql: "SELECT * FROM images WHERE group_id = ? AND position = ?",
    args: [group.id, position],
  });
  return rows[0] ? toImage(rows[0]) : null;
}

export const readImage = (image: Image) => getFile(image.storageKey);
