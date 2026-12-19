export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Defina ${name} no .env.local (veja .env.example).`);
  return value;
}
