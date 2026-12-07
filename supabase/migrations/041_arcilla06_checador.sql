-- 041: Arcilla 06 — checador del personal (entrada, descanso y salida)
--
--   * employee_pins          — PIN personal para checar (bcrypt). Tabla aparte SIN permisos para la app:
--                              solo la leen las funciones de abajo, así nadie puede bajar los hashes y adivinarlos
--   * employees.schedule     — horario por día: {"2": {"in": "16:00", "out": "20:30"}, ...} (0 = domingo)
--   * businesses.late_tolerance_min — minutos de tolerancia antes de contar retardo (10)
--   * staff_punches          — cada checada: entrada, salida a descanso, regreso, salida; foto opcional
--   * staff_punch_lookup()   — con el PIN dice quién es y qué le toca checar (sin dar acceso a la tabla de empleados)
--   * staff_punch()          — registra la checada con el PIN, validando el orden
--   * set_employee_pin()     — solo la dueña pone o cambia el PIN de cada persona
--
-- La tableta usa una sola cuenta. El reporte de horas se protege en pantalla con el PIN de la dueña.

alter table public.employees
  add column if not exists schedule jsonb not null default '{}';

create table if not exists public.employee_pins (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  pin_hash    text not null,
  updated_at  timestamptz not null default now()
);
alter table public.employee_pins enable row level security;
-- no policies: only the security definer functions below (and service_role) touch it
revoke all on table public.employee_pins from anon, authenticated;
grant select, insert, update, delete on table public.employee_pins to service_role;

alter table public.businesses
  add column if not exists late_tolerance_min integer not null default 10 check (late_tolerance_min between 0 and 120);

create table if not exists public.staff_punches (
  id          uuid primary key default uuid_generate_v4(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  kind        text not null check (kind in ('entrada', 'descanso', 'regreso', 'salida')),
  punched_at  timestamptz not null default now(),
  photo_path  text,
  note        text,
  edited_by   text,
  created_at  timestamptz not null default now()
);
alter table public.staff_punches enable row level security;
create policy "tenant_access_staff_punches" on public.staff_punches
  for all using (business_id in (select public.my_business_ids()))
  with check (business_id in (select public.my_business_ids()));
grant select, insert, update, delete on table public.staff_punches to authenticated, service_role;
create index if not exists idx_staff_punches_business on public.staff_punches(business_id, punched_at desc);
create index if not exists idx_staff_punches_employee on public.staff_punches(employee_id, punched_at desc);

-- Which punches may follow the last one of the day
create or replace function public.staff_next_kinds(p_last text)
returns text[] language sql immutable set search_path = public as $$
  select case p_last
    when 'entrada'  then array['descanso', 'salida']
    when 'descanso' then array['regreso']
    when 'regreso'  then array['descanso', 'salida']
    else array['entrada']            -- nothing today, or already left
  end
$$;

-- Employee of one of the caller's businesses whose PIN matches
create or replace function public.staff_by_pin(p_business_id uuid, p_pin text)
returns uuid language sql stable security definer set search_path = public, extensions as $$
  select e.id from public.employees e
    join public.employee_pins ep on ep.employee_id = e.id
   where e.business_id = p_business_id
     and e.business_id in (select public.my_business_ids())
     and e.is_active
     and ep.pin_hash = extensions.crypt(p_pin, ep.pin_hash)
   limit 1
$$;

create or replace function public.staff_punch_lookup(p_business_id uuid, p_pin text, p_tz text default 'America/Mexico_City')
returns table (employee_id uuid, name text, last_kind text, last_at timestamptz, next_kinds text[])
language plpgsql stable security definer set search_path = public as $$
declare
  emp uuid := public.staff_by_pin(p_business_id, p_pin);
  lk  text;
  la  timestamptz;
begin
  if emp is null then return; end if;
  select sp.kind, sp.punched_at into lk, la from public.staff_punches sp
   where sp.employee_id = emp
     and (sp.punched_at at time zone p_tz)::date = (now() at time zone p_tz)::date
   order by sp.punched_at desc limit 1;
  return query select emp, e.name, lk, la, public.staff_next_kinds(lk) from public.employees e where e.id = emp;
end;
$$;

create or replace function public.staff_punch(p_business_id uuid, p_pin text, p_kind text, p_tz text default 'America/Mexico_City')
returns table (punch_id uuid, employee_id uuid, name text, kind text, punched_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  emp uuid := public.staff_by_pin(p_business_id, p_pin);
  lk  text;
  new_id uuid;
begin
  if emp is null then raise exception 'PIN incorrecto'; end if;
  perform pg_advisory_xact_lock(hashtext('punch:' || emp::text));
  select sp.kind into lk from public.staff_punches sp
   where sp.employee_id = emp
     and (sp.punched_at at time zone p_tz)::date = (now() at time zone p_tz)::date
   order by sp.punched_at desc limit 1;
  if not (p_kind = any (public.staff_next_kinds(lk))) then
    raise exception 'No toca checar % ahora', p_kind;
  end if;
  insert into public.staff_punches (business_id, employee_id, kind)
    values (p_business_id, emp, p_kind) returning id into new_id;
  return query select sp.id, sp.employee_id, e.name, sp.kind, sp.punched_at
    from public.staff_punches sp join public.employees e on e.id = sp.employee_id where sp.id = new_id;
end;
$$;

create or replace function public.set_employee_pin(p_employee_id uuid, p_pin text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  biz uuid;
begin
  select e.business_id into biz from public.employees e
    join public.businesses b on b.id = e.business_id
   where e.id = p_employee_id and b.owner_id = auth.uid();
  if biz is null then raise exception 'not allowed'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,8}$' then raise exception 'El PIN debe tener de 4 a 8 números'; end if;
  if exists (select 1 from public.employees o join public.employee_pins op on op.employee_id = o.id
              where o.business_id = biz and o.id <> p_employee_id and o.is_active
                and op.pin_hash = extensions.crypt(p_pin, op.pin_hash)) then
    raise exception 'Ese PIN ya lo usa otra persona';
  end if;
  insert into public.employee_pins (employee_id, pin_hash)
    values (p_employee_id, extensions.crypt(p_pin, extensions.gen_salt('bf')))
    on conflict (employee_id) do update set pin_hash = excluded.pin_hash, updated_at = now();
end;
$$;

revoke all on function public.staff_next_kinds(text) from public, anon;
revoke all on function public.staff_by_pin(uuid, text) from public, anon, authenticated;
revoke all on function public.staff_punch_lookup(uuid, text, text) from public, anon;
revoke all on function public.staff_punch(uuid, text, text, text) from public, anon;
revoke all on function public.set_employee_pin(uuid, text) from public, anon;

-- Which employees already have a PIN (without exposing the hash)
create or replace function public.employees_with_pin(p_business_id uuid)
returns setof uuid language sql stable security definer set search_path = public as $$
  select ep.employee_id from public.employee_pins ep join public.employees e on e.id = ep.employee_id
   where e.business_id = p_business_id and e.business_id in (select public.my_business_ids())
$$;
revoke all on function public.employees_with_pin(uuid) from public, anon;
grant execute on function public.employees_with_pin(uuid) to authenticated;
grant execute on function public.staff_next_kinds(text) to authenticated;
grant execute on function public.staff_punch_lookup(uuid, text, text) to authenticated;
grant execute on function public.staff_punch(uuid, text, text, text) to authenticated;
grant execute on function public.set_employee_pin(uuid, text) to authenticated;
