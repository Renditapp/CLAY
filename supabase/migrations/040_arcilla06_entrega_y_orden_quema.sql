-- 040: Arcilla 06 — fecha de entrega y orden de quema automáticos
--
--   * businesses.delivery_days      — días internos para entregar (15)
--   * businesses.delivery_days_max  — hasta cuántos días se le dice al cliente (20 → "15 a 20 días")
--   * businesses.kiln_capacity      — piezas que caben en una quema, para estimar en qué quema va (40, ajustable)
--   * pieces.firing_order           — número de orden de quema (ORD) por negocio, en orden de llegada;
--                                     se asigna solo al registrar la pieza y no cambia

alter table public.businesses
  add column if not exists delivery_days integer not null default 15 check (delivery_days between 1 and 90),
  add column if not exists delivery_days_max integer not null default 20 check (delivery_days_max between 1 and 120),
  add column if not exists kiln_capacity integer not null default 40 check (kiln_capacity between 1 and 1000);

alter table public.pieces
  add column if not exists firing_order integer;

-- Existing pieces get their order by arrival
with numbered as (
  select id, row_number() over (partition by business_id order by created_at, folio) as n
    from public.pieces where firing_order is null
)
update public.pieces p set firing_order = numbered.n from numbered where numbered.id = p.id;

create unique index if not exists uq_pieces_firing_order on public.pieces(business_id, firing_order);
create index if not exists idx_pieces_queue on public.pieces(business_id, status, firing_order);

-- Same defaults as 038, plus the business delivery days and the firing order
create or replace function public.pieces_defaults()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  prefix text;
  n      integer;
  days   integer;
begin
  if tg_op = 'INSERT' then
    -- serialise numbering per business (folio of the day and firing order)
    perform pg_advisory_xact_lock(hashtext('pieces:' || new.business_id::text));
    if new.folio is null then
      prefix := 'ARC-' || to_char(coalesce(new.painted_at, current_date), 'YYYYMMDD') || '-';
      select count(*) + 1 into n from public.pieces
        where business_id = new.business_id and folio like prefix || '%';
      new.folio := prefix || lpad(n::text, 3, '0');
    end if;
    if new.firing_order is null then
      select coalesce(max(firing_order), 0) + 1 into new.firing_order
        from public.pieces where business_id = new.business_id;
    end if;
  end if;
  if new.due_internal is null then
    select delivery_days into days from public.businesses where id = new.business_id;
    new.due_internal := coalesce(new.painted_at, current_date) + coalesce(days, 15);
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
revoke all on function public.pieces_defaults() from public, anon;

-- Where a piece stands in the kiln queue: pieces still "pintada" with a lower order, plus one
create or replace function public.piece_queue_position(p_piece_id uuid)
returns integer language sql stable security invoker set search_path = public as $$
  select count(*)::integer + 1
    from public.pieces q
    join public.pieces p on p.id = p_piece_id
   where q.business_id = p.business_id
     and q.status = 'pintada'
     and q.firing_order < p.firing_order
$$;
revoke all on function public.piece_queue_position(uuid) from public, anon;
grant execute on function public.piece_queue_position(uuid) to authenticated;
