-- 043: Arcilla 06 — MINI CLAY (niños de 3 a 8 años)
--
-- Bizcocho pintado con acrílico: NO se hornea y se entrega el mismo día.
--   * services.kind = 'miniclay' — pestaña "Mini Clay" en Caja. No crea folio, ni orden de quema,
--     ni aviso de pieza lista (la app solo crea folios para 'ceramica' y 'paquete').
--   * services.min_qty            — cumpleaños Mini Clay desde 8 niños.
-- Los productos se cargan con supabase/seed/arcilla06_mini_clay.sql.

alter table public.services drop constraint if exists services_kind_check;
alter table public.services
  add constraint services_kind_check
    check (kind in ('barra', 'ceramica', 'paquete', 'miniclay', 'extra'));

-- Defensa: una pieza Mini Clay nunca debe entrar a la cola del horno.
create or replace function public.pieces_block_mini_clay()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.service_id is not null
     and exists (select 1 from public.services s where s.id = new.service_id and s.kind = 'miniclay') then
    raise exception 'Mini Clay no se hornea: no lleva folio ni orden de quema';
  end if;
  return new;
end;
$$;
revoke all on function public.pieces_block_mini_clay() from public, anon;
drop trigger if exists trg_pieces_block_mini_clay on public.pieces;
create trigger trg_pieces_block_mini_clay
  before insert on public.pieces
  for each row execute function public.pieces_block_mini_clay();
