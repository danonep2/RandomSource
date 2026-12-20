-- signed_url: endereço assinado do arquivo, reaproveitado entre consultas para aproveitar a CDN.
-- animated: se a miniatura, que é parada, deve dar lugar ao original quando o cursor passa.
alter table public.images
  add column signed_url text,
  add column animated boolean not null default false;
