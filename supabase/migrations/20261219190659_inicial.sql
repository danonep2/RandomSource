-- Estrutura completa do RandomSource: tabelas e bucket de arquivos.
-- Cole no SQL Editor do Supabase e execute uma vez.

create table public.users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table public.sessions (
  token_hash text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  expires_at timestamptz not null
);
create index on public.sessions (user_id);
create index on public.sessions (expires_at);

-- last_position guarda a última imagem entregue (0 = nenhuma ainda).
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  slug text not null,
  mode text not null check (mode in ('sequential', 'random')),
  last_position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

create table public.images (
  id uuid primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  storage_key text not null,
  filename text not null,
  content_type text not null,
  size integer not null,
  position integer not null,
  created_at timestamptz not null default now(),
  unique (group_id, position)
);

-- O Supabase publica o schema public em uma API. Com RLS ligado e nenhuma
-- política, ninguém lê nada por ela; só o servidor do site acessa as tabelas.
alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.groups enable row level security;
alter table public.images enable row level security;

-- Bucket privado: os arquivos só saem pelo site. Limite de 10 MB por arquivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', false, 10485760, array['image/gif', 'image/png', 'image/jpeg', 'image/webp']);
