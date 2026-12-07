-- 039: Arcilla 06 — fotos de piezas y servicio al cliente
--
--   * piece_photos   — una foto por etapa de la pieza (pintada, en horno, lista, entregada)
--                      ligada a la pieza, su folio, el cliente y el ticket; con fecha y quién la tomó
--   * service_notes  — servicio al cliente: queja, comentario o felicitación ligada al ticket
--                      (y opcionalmente a una pieza), con foto opcional y estado abierta/resuelta
--   * bucket privado `arcilla-fotos` en Supabase Storage. Ruta: <business_id>/<año-mes>/<uuid>.jpg
--     Solo el negocio dueño de la carpeta puede leer, subir o borrar (las fotos se ven con URL firmada).

-- ── Service notes (servicio al cliente) ────────────────────────────────────
create table if not exists public.service_notes (
  id             uuid primary key default uuid_generate_v4(),
  business_id    uuid not null references public.businesses(id) on delete cascade,
  transaction_id uuid references public.transactions(id) on delete set null,
  piece_id       uuid references public.pieces(id) on delete set null,
  client_id      uuid references public.clients(id) on delete set null,
  receipt        text,
  customer_name  text,
  customer_phone text,
  kind           text not null default 'comentario'
                   check (kind in ('queja', 'comentario', 'felicitacion')),
  body           text not null,
  status         text not null default 'abierta' check (status in ('abierta', 'resuelta')),
  resolution     text,
  resolved_at    timestamptz,
  created_by     text,
  created_at     timestamptz not null default now()
);
alter table public.service_notes enable row level security;
create policy "tenant_access_service_notes" on public.service_notes
  for all using (business_id in (select public.my_business_ids()))
  with check (business_id in (select public.my_business_ids()));
grant select, insert, update, delete on table public.service_notes to authenticated, service_role;
create index if not exists idx_service_notes_business on public.service_notes(business_id, created_at desc);
create index if not exists idx_service_notes_transaction on public.service_notes(transaction_id);

-- ── Piece photos ───────────────────────────────────────────────────────────
create table if not exists public.piece_photos (
  id              uuid primary key default uuid_generate_v4(),
  business_id     uuid not null references public.businesses(id) on delete cascade,
  piece_id        uuid references public.pieces(id) on delete cascade,
  service_note_id uuid references public.service_notes(id) on delete cascade,
  transaction_id  uuid references public.transactions(id) on delete set null,
  client_id       uuid references public.clients(id) on delete set null,
  folio           text,
  stage           text not null
                    check (stage in ('pintada', 'en_horno', 'lista', 'entregada', 'servicio')),
  storage_path    text not null,
  width           integer,
  height          integer,
  size_bytes      integer,
  note            text,
  taken_by        text,
  taken_at        timestamptz not null default now(),
  check (piece_id is not null or service_note_id is not null)
);
alter table public.piece_photos enable row level security;
create policy "tenant_access_piece_photos" on public.piece_photos
  for all using (business_id in (select public.my_business_ids()))
  with check (business_id in (select public.my_business_ids()));
grant select, insert, update, delete on table public.piece_photos to authenticated, service_role;
create index if not exists idx_piece_photos_piece on public.piece_photos(piece_id, taken_at);
create index if not exists idx_piece_photos_note on public.piece_photos(service_note_id);
create index if not exists idx_piece_photos_business on public.piece_photos(business_id, taken_at desc);

-- Fill folio, client and ticket from the piece so each photo stays tied to them
create or replace function public.piece_photos_defaults()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  p record;
begin
  if new.piece_id is not null then
    select folio, client_id, transaction_id into p from public.pieces where id = new.piece_id;
    new.folio          := coalesce(new.folio, p.folio);
    new.client_id      := coalesce(new.client_id, p.client_id);
    new.transaction_id := coalesce(new.transaction_id, p.transaction_id);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_piece_photos_defaults on public.piece_photos;
create trigger trg_piece_photos_defaults
  before insert on public.piece_photos
  for each row execute function public.piece_photos_defaults();
revoke all on function public.piece_photos_defaults() from public, anon;

-- ── Storage bucket (private) and its policies ──────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arcilla-fotos', 'arcilla-fotos', false, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- First folder of the path must be one of the caller's businesses
drop policy if exists "arcilla_fotos_select" on storage.objects;
create policy "arcilla_fotos_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'arcilla-fotos'
         and (storage.foldername(name))[1] in (select id::text from public.my_business_ids() as id));

drop policy if exists "arcilla_fotos_insert" on storage.objects;
create policy "arcilla_fotos_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'arcilla-fotos'
              and (storage.foldername(name))[1] in (select id::text from public.my_business_ids() as id));

drop policy if exists "arcilla_fotos_delete" on storage.objects;
create policy "arcilla_fotos_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'arcilla-fotos'
         and (storage.foldername(name))[1] in (select id::text from public.my_business_ids() as id));
