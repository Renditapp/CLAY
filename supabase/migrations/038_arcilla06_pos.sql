-- 038: Arcilla 06 — café + pintura de cerámica en bizcocho
--
-- Adds what the café needs on top of the Pronto POS:
--   * services.kind       — barra | ceramica | paquete | extra (ticket reports bar and ceramics apart)
--   * services cost data  — piece code, cost, minimum people (paquetes)
--   * transactions        — Mercado Pago methods, mixed payments, tip, table, shift, bar/ceramics split
--   * open_tabs           — cuentas abiertas por mesa o nombre
--   * pieces              — folio ARC-AAAAMMDD-NNN per painted piece and its states
--   * firings             — each kiln firing (Haras, $815 by default)
--   * cash_shifts         — apertura con fondo, corte (esperado vs contado)
--   * cash_movements      — entradas y salidas de efectivo del turno
--   * owner PIN           — unlocks the owner-only views (cost and margin) on the shared tablet

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ── Products: kind and cost data ───────────────────────────────────────────
alter table public.services
  add column if not exists kind text not null default 'barra'
    check (kind in ('barra', 'ceramica', 'paquete', 'extra')),
  add column if not exists piece_code text,
  add column if not exists size_label text,
  add column if not exists cost_price numeric(10,2),
  add column if not exists min_qty integer;

-- ── Transactions: payments ─────────────────────────────────────────────────
alter table public.transactions drop constraint if exists transactions_payment_method_check;
alter table public.transactions
  add constraint transactions_payment_method_check
    check (payment_method in ('cash', 'card', 'transfer', 'online', 'mp_point', 'mp_qr', 'mixed'));

alter table public.transactions
  add column if not exists payments jsonb not null default '[]',
  add column if not exists tip numeric(10,2) not null default 0,
  add column if not exists discount numeric(10,2) not null default 0,
  add column if not exists table_label text,
  add column if not exists shift_id uuid,
  add column if not exists barra_amount numeric(10,2) not null default 0,
  add column if not exists ceramica_amount numeric(10,2) not null default 0,
  add column if not exists is_deposit boolean not null default false;

-- ── Open tabs (cuentas abiertas) ───────────────────────────────────────────
create table if not exists public.open_tabs (
  id          uuid primary key default uuid_generate_v4(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  label       text not null,
  client_id   uuid references public.clients(id) on delete set null,
  items       jsonb not null default '[]',
  people      integer,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.open_tabs enable row level security;
create policy "tenant_access_open_tabs" on public.open_tabs
  for all using (business_id in (select public.my_business_ids()));
grant select, insert, update, delete on table public.open_tabs to authenticated, service_role;
create index if not exists idx_open_tabs_business on public.open_tabs(business_id);

-- ── Cash shifts and movements ──────────────────────────────────────────────
create table if not exists public.cash_shifts (
  id            uuid primary key default uuid_generate_v4(),
  business_id   uuid not null references public.businesses(id) on delete cascade,
  opened_by     text not null,
  opened_at     timestamptz not null default now(),
  opening_float numeric(10,2) not null default 0,
  closed_at     timestamptz,
  closed_by     text,
  expected_cash numeric(10,2),
  counted_cash  numeric(10,2),
  difference    numeric(10,2),
  count_detail  jsonb,
  notes         text,
  status        text not null default 'open' check (status in ('open', 'closed'))
);
alter table public.cash_shifts enable row level security;
create policy "tenant_access_cash_shifts" on public.cash_shifts
  for all using (business_id in (select public.my_business_ids()));
grant select, insert, update, delete on table public.cash_shifts to authenticated, service_role;
create index if not exists idx_cash_shifts_business on public.cash_shifts(business_id, opened_at desc);
-- At most one open shift per business
create unique index if not exists uq_cash_shifts_one_open on public.cash_shifts(business_id) where status = 'open';

alter table public.transactions
  drop constraint if exists transactions_shift_id_fkey;
alter table public.transactions
  add constraint transactions_shift_id_fkey foreign key (shift_id) references public.cash_shifts(id) on delete set null;

create table if not exists public.cash_movements (
  id          uuid primary key default uuid_generate_v4(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  shift_id    uuid not null references public.cash_shifts(id) on delete cascade,
  type        text not null check (type in ('in', 'out')),
  amount      numeric(10,2) not null check (amount > 0),
  reason      text not null,
  created_by  text,
  created_at  timestamptz not null default now()
);
alter table public.cash_movements enable row level security;
create policy "tenant_access_cash_movements" on public.cash_movements
  for all using (business_id in (select public.my_business_ids()));
grant select, insert, update, delete on table public.cash_movements to authenticated, service_role;
create index if not exists idx_cash_movements_shift on public.cash_movements(shift_id);

-- ── Firings (quemas) ───────────────────────────────────────────────────────
create table if not exists public.firings (
  id          uuid primary key default uuid_generate_v4(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  fired_on    date not null,
  place       text not null default 'Haras',
  cost        numeric(10,2) not null default 815,
  notes       text,
  created_at  timestamptz not null default now()
);
alter table public.firings enable row level security;
create policy "tenant_access_firings" on public.firings
  for all using (business_id in (select public.my_business_ids()));
grant select, insert, update, delete on table public.firings to authenticated, service_role;

-- ── Pieces (folios) ────────────────────────────────────────────────────────
create table if not exists public.pieces (
  id               uuid primary key default uuid_generate_v4(),
  business_id      uuid not null references public.businesses(id) on delete cascade,
  transaction_id   uuid references public.transactions(id) on delete set null,
  client_id        uuid references public.clients(id) on delete set null,
  service_id       uuid references public.services(id) on delete set null,
  folio            text,
  piece_name       text not null,
  customer_name    text,
  customer_phone   text,
  status           text not null default 'pintada'
                     check (status in ('pintada', 'en_horno', 'lista', 'entregada')),
  painted_at       date not null default current_date,
  due_internal     date,
  celebration_date date,
  firing_id        uuid references public.firings(id) on delete set null,
  ready_at         date,
  hold_until       date,
  notified_at      timestamptz,
  delivered_at     timestamptz,
  balance_due      numeric(10,2) not null default 0,
  notes            text,
  created_at       timestamptz not null default now(),
  unique (business_id, folio)
);
alter table public.pieces enable row level security;
create policy "tenant_access_pieces" on public.pieces
  for all using (business_id in (select public.my_business_ids()));
grant select, insert, update, delete on table public.pieces to authenticated, service_role;
create index if not exists idx_pieces_business_status on public.pieces(business_id, status);

-- Folio ARC-AAAAMMDD-NNN, internal delivery date (+15 days) and hold (+30 days after ready)
create or replace function public.pieces_defaults()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  prefix text;
  n      integer;
begin
  if new.folio is null then
    prefix := 'ARC-' || to_char(coalesce(new.painted_at, current_date), 'YYYYMMDD') || '-';
    -- serialise folio numbering per business and day
    perform pg_advisory_xact_lock(hashtext(new.business_id::text || prefix));
    select count(*) + 1 into n from public.pieces
      where business_id = new.business_id and folio like prefix || '%';
    new.folio := prefix || lpad(n::text, 3, '0');
  end if;
  if new.due_internal is null then
    new.due_internal := coalesce(new.painted_at, current_date) + 15;
  end if;
  if new.status = 'lista' and new.ready_at is null then
    new.ready_at := current_date;
  end if;
  if new.ready_at is not null and new.hold_until is null then
    new.hold_until := new.ready_at + 30;
  end if;
  if new.status = 'entregada' and new.delivered_at is null then
    new.delivered_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_pieces_defaults on public.pieces;
create trigger trg_pieces_defaults
  before insert or update on public.pieces
  for each row execute function public.pieces_defaults();

-- ── Owner PIN (owner-only views on a shared tablet) ────────────────────────
alter table public.businesses add column if not exists owner_pin_hash text;

create or replace function public.set_owner_pin(p_business_id uuid, p_pin text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from public.businesses where id = p_business_id and owner_id = auth.uid()) then
    raise exception 'not allowed';
  end if;
  if length(coalesce(p_pin, '')) < 4 then
    raise exception 'PIN must have at least 4 digits';
  end if;
  update public.businesses
     set owner_pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf'))
   where id = p_business_id;
end;
$$;

create or replace function public.check_owner_pin(p_business_id uuid, p_pin text)
returns boolean language sql security definer stable set search_path = public, extensions as $$
  select coalesce(
    (select owner_pin_hash = extensions.crypt(p_pin, owner_pin_hash)
       from public.businesses
      where id = p_business_id and id in (select public.my_business_ids())),
    false)
$$;

create or replace function public.has_owner_pin(p_business_id uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select coalesce(
    (select owner_pin_hash is not null from public.businesses
      where id = p_business_id and id in (select public.my_business_ids())),
    false)
$$;

revoke all on function public.set_owner_pin(uuid, text) from public, anon;
revoke all on function public.check_owner_pin(uuid, text) from public, anon;
revoke all on function public.has_owner_pin(uuid) from public, anon;
grant execute on function public.set_owner_pin(uuid, text) to authenticated;
grant execute on function public.check_owner_pin(uuid, text) to authenticated;
grant execute on function public.has_owner_pin(uuid) to authenticated;
revoke all on function public.pieces_defaults() from public, anon;
