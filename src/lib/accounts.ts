import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db, isUniqueViolation } from "./db.ts";
import { usernameError } from "./rules.ts";

export type User = { id: string; username: string };

export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt, 64)).toString("hex")}`;
}

async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":").map((part) => Buffer.from(part, "hex"));
  return timingSafeEqual(await derive(password, salt, hash.length), hash);
}

export async function createUser(rawUsername: string, password: string): Promise<User | { error: string }> {
  const username = rawUsername.trim().toLowerCase();
  const invalid = usernameError(username);
  if (invalid) return { error: invalid };
  if (password.length < 8 || password.length > 200) return { error: "A senha precisa ter pelo menos 8 caracteres." };

  const user = { id: randomUUID(), username };
  try {
    await (await db()).execute({
      sql: "INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)",
      args: [user.id, username, await hashPassword(password), Date.now()],
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { error: "Esse usuário já existe. Escolha outro." };
    throw error;
  }
  return user;
}

export async function verifyLogin(rawUsername: string, password: string): Promise<User | null> {
  if (password.length > 200) return null;
  const { rows } = await (await db()).execute({
    sql: "SELECT * FROM users WHERE username = ?",
    args: [rawUsername.trim().toLowerCase()],
  });
  const row = rows[0];
  if (!row || !(await checkPassword(password, String(row.password_hash)))) return null;
  return { id: String(row.id), username: String(row.username) };
}

/** Cria a sessão e devolve o token do cookie; o banco guarda só o hash dele. */
export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await (await db()).batch(
    [
      { sql: "DELETE FROM sessions WHERE expires_at < ?", args: [Date.now()] },
      {
        sql: "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
        args: [hashToken(token), userId, Date.now() + SESSION_MS],
      },
    ],
    "write",
  );
  return token;
}

export async function findSessionUser(token: string): Promise<User | null> {
  const { rows } = await (await db()).execute({
    sql: `SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.expires_at > ?`,
    args: [hashToken(token), Date.now()],
  });
  return rows[0] ? { id: String(rows[0].id), username: String(rows[0].username) } : null;
}

export async function deleteSession(token: string): Promise<void> {
  await (await db()).execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [hashToken(token)] });
}
