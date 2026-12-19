import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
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

  const passwordHash = await hashPassword(password);
  try {
    const [user] = await db()<User[]>`
      INSERT INTO users (username, password_hash) VALUES (${username}, ${passwordHash})
      RETURNING id, username`;
    return user;
  } catch (error) {
    if (isUniqueViolation(error)) return { error: "Esse usuário já existe. Escolha outro." };
    throw error;
  }
}

export async function verifyLogin(rawUsername: string, password: string): Promise<User | null> {
  if (password.length > 200) return null;
  const [row] = await db()<(User & { passwordHash: string })[]>`
    SELECT id, username, password_hash FROM users WHERE username = ${rawUsername.trim().toLowerCase()}`;
  if (!row || !(await checkPassword(password, row.passwordHash))) return null;
  return { id: row.id, username: row.username };
}

/** Cria a sessão e devolve o token do cookie; o banco guarda só o hash dele. */
export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const sql = db();
  await sql`DELETE FROM sessions WHERE expires_at < now()`;
  await sql`
    INSERT INTO sessions (token_hash, user_id, expires_at)
    VALUES (${hashToken(token)}, ${userId}, ${new Date(Date.now() + SESSION_MS)})`;
  return token;
}

export async function findSessionUser(token: string): Promise<User | null> {
  const [user] = await db()<User[]>`
    SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now()`;
  return user ?? null;
}

export async function deleteSession(token: string): Promise<void> {
  await db()`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
}
