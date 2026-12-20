# RandomSource

Várias imagens ou GIFs em uma única URL. Cada consulta a `/usuario/grupo` devolve uma imagem
diferente do grupo, em ordem sequencial ou aleatória.

## Configurar o Supabase

Dados e arquivos ficam no Supabase: Postgres para contas, grupos e imagens; Storage para os arquivos.

1. Crie um projeto em [supabase.com](https://supabase.com) e guarde a senha do banco.
2. No **SQL Editor**, execute o conteúdo dos arquivos de `supabase/migrations/`, em ordem.
   Isso cria as tabelas e o bucket privado `images`.
3. Copie `.env.example` para `.env.local` e preencha as três variáveis com os dados do projeto.

## Rodar

```
npm install
npm run dev
```

Abra http://localhost:3000. `npm test` roda os testes das regras com um Postgres em memória, sem tocar
no seu projeto Supabase; `npm run typecheck` confere os tipos.

## Como funciona

- O nome do grupo vira um trecho de URL ("Meus Gatos" → `meus-gatos`) e é único por usuário.
- **Sequencial** segue a ordem de envio e recomeça no final. A posição é do grupo, compartilhada por
  todos que consultam a URL.
- **Aleatória** nunca entrega a mesma imagem duas vezes seguidas.
- Cada imagem pode ter até 5 MB e cada grupo, até 8 imagens (`src/lib/rules.ts`; o tamanho também é
  limitado no bucket).
- A resposta é a própria imagem (não um redirecionamento) e sai com `Cache-Control: no-store`.
  Se a mesma URL aparece várias vezes em uma página, o navegador pode baixar só uma vez; acrescente
  um parâmetro qualquer (`?1`, `?2`) para forçar consultas separadas. Serviços com proxy de imagens
  próprio também podem guardar cópia.

- PNG e JPG viram WebP no envio, quando isso os deixa menores. GIFs e outras animações ficam como foram
  enviados. O painel usa miniaturas paradas e mostra a animação ao passar o cursor.
- O navegador nunca fala com o Supabase: todo acesso passa pelo servidor. As tabelas têm RLS ligado e
  nenhuma política, então a API pública do projeto não devolve nada.
- As contas são próprias do site (tabela `users`), não do Supabase Auth, porque o cadastro não pede e-mail.

## Antes de publicar na Vercel

1. Defina `DATABASE_URL`, `SUPABASE_URL` e `SUPABASE_SECRET_KEY` nas variáveis de ambiente do projeto
   e escolha para as funções uma região próxima à do Supabase.
2. **Envio:** a Vercel limita o corpo da requisição a 4,5 MB. Para chegar aos 5 MB, envie do
   navegador direto para o Storage com URLs assinadas.
3. **Contas:** ainda faltam limite de tentativas de login e recuperação de senha.

## Licença

[MIT](LICENSE)
