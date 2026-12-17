-- Arcilla 06: productos MINI CLAY (Word MINI_CLAY_NINOS_PROPUESTA_2026-12-16 + decisión 17-dic: sin oso en cumpleaños).
-- Córrelo en Supabase → SQL Editor después de la migración 043. No duplica: salta los que ya existen por nombre.
-- Todos incluyen jugo. Merienda = chocolate frío o caliente + galleta en lugar del jugo. Hermanos = 2 piezas iguales + 2 jugos.
-- Cumpleaños = pieza + chocolate frío + galleta + jugo + palomitas, desde 8 niños.
-- Costo = lo que dice el Word que "te deja" (precio sin IVA − comisión 3.5% − costo); cámbialo en Ajustes si confirmas tickets.
do $$
declare b uuid;
begin
  select id into b from public.businesses order by created_at limit 1;
  if b is null then raise exception 'Primero crea tu negocio en la app'; end if;
  insert into public.services (business_id, name, price, duration_min, category, kind, size_label, cost_price, min_qty, image_url)
  select b, v.name, v.price, 0, v.category, 'miniclay', 'No hornear', v.cost, v.min_qty, v.img
    from (values
    ('Mini Clay con jugo · Puerco alcancía', 185, 'Mini Clay · Con jugo', 54.01, null, '/piezas/CEEL-PUERUNIC-PEQ-55.jpg'),
    ('Mini Clay con jugo · Muñeco maceta sentado', 185, 'Mini Clay · Con jugo', 61.01, null, '/piezas/CEEL-MUNEMACE-PEQ-56.jpg'),
    ('Mini Clay con jugo · Maceta hexagonal geo', 155, 'Mini Clay · Con jugo', 46.2, null, '/piezas/CEEL-MACEHEXA-MIN-36.jpg'),
    ('Mini Clay con jugo · Oso geo (alcancía o maceta)', 235, 'Mini Clay · Con jugo', 79.36, null, '/piezas/CEEL-OSOALCA-MED-54.jpg'),
    ('Mini Clay merienda · Puerco alcancía', 299, 'Mini Clay · Merienda (chocolate + galleta)', 101.29, null, '/piezas/CEEL-PUERUNIC-PEQ-55.jpg'),
    ('Mini Clay merienda · Muñeco maceta sentado', 299, 'Mini Clay · Merienda (chocolate + galleta)', 107.29, null, '/piezas/CEEL-MUNEMACE-PEQ-56.jpg'),
    ('Mini Clay merienda · Maceta hexagonal geo', 269, 'Mini Clay · Merienda (chocolate + galleta)', 93.48, null, '/piezas/CEEL-MACEHEXA-MIN-36.jpg'),
    ('Mini Clay merienda · Oso geo (alcancía o maceta)', 349, 'Mini Clay · Merienda (chocolate + galleta)', 126.65, null, '/piezas/CEEL-OSOALCA-MED-54.jpg'),
    ('Mini Clay hermanos · Puerco alcancía', 349, 'Mini Clay · Hermanos (2 piezas iguales + 2 jugos)', 108.65, null, '/piezas/CEEL-PUERUNIC-PEQ-55.jpg'),
    ('Mini Clay hermanos · Muñeco maceta sentado', 349, 'Mini Clay · Hermanos (2 piezas iguales + 2 jugos)', 121.65, null, '/piezas/CEEL-MUNEMACE-PEQ-56.jpg'),
    ('Mini Clay hermanos · Maceta hexagonal geo', 289, 'Mini Clay · Hermanos (2 piezas iguales + 2 jugos)', 93.02, null, '/piezas/CEEL-MACEHEXA-MIN-36.jpg'),
    ('Mini Clay hermanos · Oso geo (alcancía o maceta)', 449, 'Mini Clay · Hermanos (2 piezas iguales + 2 jugos)', 158.35, null, '/piezas/CEEL-OSOALCA-MED-54.jpg'),
    ('Mini Clay cumpleaños · Puerco alcancía', 329, 'Mini Clay · Cumpleaños por niño (mín. 8)', 115.11, 8, '/piezas/CEEL-PUERUNIC-PEQ-55.jpg'),
    ('Mini Clay cumpleaños · Muñeco maceta sentado', 329, 'Mini Clay · Cumpleaños por niño (mín. 8)', 122.11, 8, '/piezas/CEEL-MUNEMACE-PEQ-56.jpg'),
    ('Mini Clay cumpleaños · Maceta hexagonal geo', 299, 'Mini Clay · Cumpleaños por niño (mín. 8)', 108.29, 8, '/piezas/CEEL-MACEHEXA-MIN-36.jpg')
    ) as v(name, price, category, cost, min_qty, img)
   where not exists (select 1 from public.services s where s.business_id = b and s.name = v.name);
end $$;
