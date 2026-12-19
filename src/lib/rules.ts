// Regras compartilhadas entre servidor e navegador.

export type Mode = "sequential" | "random";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_TYPES = "image/gif,image/png,image/jpeg,image/webp";

/** "Meus Gatos!" -> "meus-gatos" */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 50)
    .replace(/^-+|-+$/g, "");
}

// O usuário é o primeiro trecho da URL, então não pode colidir com páginas do site.
const RESERVED = new Set([
  "api", "painel", "entrar", "cadastro", "sair", "admin", "static", "public", "assets", "www",
]);

export function usernameError(username: string): string | null {
  if (!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(username)) {
    return "Use de 3 a 30 caracteres: letras sem acento, números, hífen ou sublinhado.";
  }
  if (RESERVED.has(username)) return "Esse nome é reservado. Escolha outro.";
  return null;
}
