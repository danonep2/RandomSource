# RandomSource

Várias imagens ou GIFs em uma única URL. Cada consulta a `/usuario/grupo` devolve uma imagem
diferente do grupo, em ordem sequencial ou aleatória.

## Rodar

```
npm install
npm run dev
```

Abra http://localhost:3000. O banco (SQLite) e os arquivos enviados ficam em `data/`; apague essa
pasta para recomeçar do zero.

`npm test` roda os testes das regras, `npm run typecheck` confere os tipos.

## Como funciona

- O nome do grupo vira um trecho de URL ("Meus Gatos" → `meus-gatos`) e é único por usuário.
- **Sequencial** segue a ordem de envio e recomeça no final. A posição é do grupo, compartilhada por
  todos que consultam a URL.
- **Aleatória** nunca entrega a mesma imagem duas vezes seguidas.
- A resposta é a própria imagem (não um redirecionamento) e sai com `Cache-Control: no-store`.
  Se a mesma URL aparece várias vezes em uma página, o navegador pode baixar só uma vez; acrescente
  um parâmetro qualquer (`?1`, `?2`) para forçar consultas separadas. Serviços com proxy de imagens
  próprio também podem guardar cópia.

## Antes de publicar na Vercel

O disco da Vercel não é persistente, então a versão local não funciona lá sem estes passos:

1. **Banco:** crie um banco Turso (libSQL) e defina `DATABASE_URL` e `DATABASE_AUTH_TOKEN`.
   O código usa o mesmo cliente para o arquivo local e para o remoto.
2. **Arquivos:** reimplemente as três funções de `src/lib/storage.ts` com Vercel Blob ou S3.
3. **Envio:** a Vercel limita o corpo da requisição a 4,5 MB. Para manter os 10 MB, envie do
   navegador direto para o Blob/S3.
4. **Contas:** ainda faltam limite de tentativas de login e recuperação de senha.

## Licença

[MIT](LICENSE)
