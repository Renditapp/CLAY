-- 042: Arcilla 06 — foto de cada pieza en el catálogo y leche en bebidas
--
--   * services.image_url       — foto del producto (las piezas en bizcocho vienen en /public/piezas/<clave>.jpg)
--   * services.asks_milk       — la bebida pide tipo de leche al agregarla (entera, deslactosada o vegetal)
--   * businesses.plant_milk_extra — cargo por leche vegetal ($12); entera y deslactosada no cambian el precio

alter table public.services
  add column if not exists image_url text,
  add column if not exists asks_milk boolean not null default false;

alter table public.businesses
  add column if not exists plant_milk_extra numeric(10,2) not null default 12 check (plant_milk_extra >= 0);

-- Drinks already loaded with milk
update public.services
   set asks_milk = true
 where kind = 'barra'
   and name ~* '(latte|capuchino|cappuccino|moka|mocha|matcha|chocolate|chai|frapp)'
   and name !~* '(galleta|pan|pastel)';

-- Pieces already loaded get their bizcocho photo by code
update public.services
   set image_url = '/piezas/' || piece_code || '.jpg'
 where kind = 'ceramica' and piece_code is not null and image_url is null
   and piece_code <> 'NUEV-POR-CONFIRMAR-134';
