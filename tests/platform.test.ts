import assert from "node:assert/strict";
import { after, test } from "node:test";
import sharp from "sharp";
import { startFakeSupabase } from "./fake-supabase.ts";

const supabase = await startFakeSupabase();
after(() => supabase.stop());
Object.assign(process.env, supabase.env);
const accounts = await import("../src/lib/accounts.ts");
const groups = await import("../src/lib/groups.ts");
const { db } = await import("../src/lib/db.ts");
const { slugify } = await import("../src/lib/rules.ts");

const gif = (n: number) => new Uint8Array([...Buffer.from("GIF89a"), n]);

const usernames = new Map<string, string>();

async function newUser(name: string) {
  const user = await accounts.createUser(name, "senha-de-teste");
  assert.ok(!("error" in user));
  usernames.set(user.id, user.username);
  return user;
}

async function newGroup(userId: string, name: string, mode: "sequential" | "random", count: number) {
  const created = await groups.createGroup(userId, name, mode);
  assert.ok("slug" in created);
  const group = await groups.findGroup(userId, created.slug);
  assert.ok(group);
  for (let i = 1; i <= count; i++) assert.equal(await groups.addImage(group.id, `${i}.gif`, gif(i)), "ok");
  return { ...group, username: usernames.get(userId)! };
}

async function take(group: { username: string; slug: string }, count: number) {
  const names: (string | undefined)[] = [];
  for (let i = 0; i < count; i++) names.push((await groups.nextImage(group.username, group.slug))?.image?.filename);
  return names;
}

test("contas: duplicado, reservado, senha e sessão", async () => {
  const user = await newUser("Maria");
  assert.equal(user.username, "maria");
  assert.ok("error" in (await accounts.createUser("MARIA", "senha-de-teste")));
  assert.ok("error" in (await accounts.createUser("painel", "senha-de-teste")));
  assert.ok("error" in (await accounts.createUser("joao", "curta")));
  assert.equal(await accounts.verifyLogin("maria", "errada123"), null);
  assert.deepEqual(await accounts.verifyLogin("maria", "senha-de-teste"), user);
  const token = await accounts.createSession(user.id);
  assert.deepEqual(await accounts.findSessionUser(token), user);
  await accounts.deleteSession(token);
  assert.equal(await accounts.findSessionUser(token), null);
});

test("nome do grupo é único por usuário", async () => {
  const [a, b] = [await newUser("ana"), await newUser("bia")];
  assert.equal(slugify("  Meus Gatos & Cães! "), "meus-gatos-caes");
  await newGroup(a.id, "Meus Gatos", "random", 0);
  assert.ok("error" in (await groups.createGroup(a.id, "meus gatos", "random")));
  assert.ok("slug" in (await groups.createGroup(b.id, "Meus Gatos", "random")));
  assert.ok("error" in (await groups.createGroup(a.id, "!!!", "random")));
});

test("sequencial percorre em ordem, dá a volta e tolera exclusão", async () => {
  const group = await newGroup((await newUser("seq")).id, "g", "sequential", 3);
  assert.deepEqual(await take(group, 4), ["1.gif", "2.gif", "3.gif", "1.gif"]);
  await groups.deleteImage((await groups.listImages(group.id))[1]);
  assert.deepEqual(await take(group, 2), ["3.gif", "1.gif"]);
});

test("consultas simultâneas não repetem a mesma imagem", async () => {
  const group = await newGroup((await newUser("conc")).id, "g", "sequential", 5);
  const served = await Promise.all(Array.from({ length: 5 }, () => groups.nextImage(group.username, group.slug)));
  assert.equal(new Set(served.map((next) => next?.image?.id)).size, 5);
});

test("envios simultâneos ao mesmo grupo entram todos", async () => {
  const group = await newGroup((await newUser("envios")).id, "g", "sequential", 0);
  await Promise.all([1, 2, 3, 4, 5].map((n) => groups.addImage(group.id, `${n}.gif`, gif(n))));
  assert.equal((await groups.listImages(group.id)).length, 5);
});

test("grupo aceita no máximo 8 imagens, mesmo em envios simultâneos", async () => {
  const group = await newGroup((await newUser("limite")).id, "g", "sequential", 6);
  const before = supabase.files.size;
  const results = await Promise.all([7, 8, 9, 10].map((n) => groups.addImage(group.id, `${n}.gif`, gif(n))));
  assert.deepEqual(results.sort(), ["full", "full", "ok", "ok"]);
  assert.equal(supabase.files.size, before + 2); // os recusados não deixam arquivo para trás
  await groups.deleteImage((await groups.listImages(group.id))[0]);
  assert.equal(await groups.addImage(group.id, "11.gif", gif(11)), "ok");
});

test("aleatório nunca repete em seguida e usa todas", async () => {
  const group = await newGroup((await newUser("rand")).id, "g", "random", 4);
  const served = await take(group, 200);
  served.forEach((name, i) => assert.notEqual(name, served[i - 1]));
  assert.equal(new Set(served).size, 4);
});

test("grupo com uma imagem, vazio e arquivo inválido", async () => {
  const user = await newUser("bordas");
  for (const mode of ["random", "sequential"] as const) {
    assert.deepEqual(await take(await newGroup(user.id, `uma ${mode}`, mode, 1), 2), ["1.gif", "1.gif"]);
    assert.deepEqual(await take(await newGroup(user.id, `vazio ${mode}`, mode, 0), 1), [undefined]);
  }
  const group = await newGroup(user.id, "invalido", "random", 0);
  assert.equal(await groups.addImage(group.id, "x.gif", Buffer.from("<svg onload=1>")), "invalid");
});

test("imagem só é acessível ao dono e excluir o grupo apaga os arquivos", async () => {
  const [owner, other] = [await newUser("dono"), await newUser("outro")];
  const group = await newGroup(owner.id, "g", "random", 2);
  const [image] = await groups.listImages(group.id);
  const page = await groups.findGroupWithImages(owner.id, "g");
  assert.deepEqual(page?.images.map((item) => item.filename), ["1.gif", "2.gif"]);
  assert.equal(await groups.findGroupWithImages(other.id, "g"), null);
  assert.ok(await groups.findOwnedImage(owner.id, image.id));
  assert.equal(await groups.findOwnedImage(other.id, image.id), null);
  assert.equal(await groups.findOwnedImage(owner.id, "nao-e-uuid"), null);
  assert.deepEqual(new Uint8Array(await new Response(await groups.readImage(image)).arrayBuffer()), gif(1));
  await groups.deleteGroup(group.id);
  assert.ok(!supabase.files.has(image.storageKey));
  assert.equal(await groups.findPublicGroup("dono", "g"), null);
});

test("PNG vira WebP menor, animações ficam intactas e todas ganham miniatura", async () => {
  const user = await newUser("formatos");
  const group = await newGroup(user.id, "g", "sequential", 0);
  const noise = { width: 600, height: 400, channels: 3, background: "#888", noise: { type: "gaussian", mean: 128, sigma: 20 } } as const;
  const png = await sharp({ create: noise }).png().toBuffer();
  const frames = await Promise.all(["red", "blue"].map((background) =>
    sharp({ create: { width: 20, height: 20, channels: 3, background } }).png().toBuffer()));
  const animation = await sharp(frames, { join: { animated: true } }).gif().toBuffer();
  // Só o bloco acTL antes do IDAT, que é como se reconhece um PNG animado.
  const apng = Buffer.concat([png.subarray(0, 33), Buffer.from("\0\0\0\x08acTL\0\0\0\x02\0\0\0\0\0\0\0\0", "latin1"), png.subarray(33)]);
  for (const [name, bytes] of [["a.png", png], ["b.gif", animation], ["c.png", apng]] as const) {
    assert.equal(await groups.addImage(group.id, name, bytes), "ok");
  }
  const [still, gifImage, apngImage] = await groups.listImages(group.id);
  assert.deepEqual([still.contentType, still.animated], ["image/webp", false]);
  assert.ok(still.size < png.byteLength);
  assert.deepEqual([gifImage.contentType, gifImage.animated], ["image/gif", true]);
  assert.deepEqual(supabase.files.get(gifImage.storageKey), animation);
  assert.deepEqual([apngImage.contentType, apngImage.animated], ["image/png", true]);
  for (const image of [still, gifImage]) {
    const mini = await sharp(supabase.files.get(groups.miniKey(image.id))).metadata();
    assert.deepEqual([mini.format, mini.pages ?? 1], ["webp", 1]);
  }
  await groups.deleteImage(still);
  assert.ok(!supabase.files.has(still.storageKey) && !supabase.files.has(groups.miniKey(still.id)));
});

test("endereço assinado é reaproveitado e renovado quando deixa de valer", async () => {
  const group = await newGroup((await newUser("assinado")).id, "g", "random", 1);
  const load = async () => (await groups.nextImage(group.username, group.slug))!.image!;
  const read = async () => new Response(await groups.readImage(await load())).arrayBuffer();
  assert.equal((await load()).signedUrl, null);
  await read();
  const { signedUrl, id } = await load();
  assert.ok(signedUrl);
  await read();
  assert.equal((await load()).signedUrl, signedUrl);
  await db()`UPDATE images SET signed_url = ${signedUrl.replace(".gif", ".vencido")} WHERE id = ${id}`;
  assert.deepEqual(new Uint8Array(await read()), gif(1));
  assert.ok((await load()).signedUrl?.includes(".gif"));
  assert.equal(await groups.nextImage(group.username, "nao-existe"), null);
});
