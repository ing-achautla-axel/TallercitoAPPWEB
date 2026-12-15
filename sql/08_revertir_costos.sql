-- Revierte 08: devuelve los costos a catalogo.costo y a las partidas de las notas (desde las tablas de costos).
drop trigger if exists catalogo_aislar_costo on public.catalogo;
drop trigger if exists notas_aislar_costos on public.notas;
drop trigger if exists notas_limpiar_costos on public.notas;
drop trigger if exists catalogo_limpiar_costo on public.catalogo;
update public.catalogo c set costo = k.costo from public.catalogo_costos k where k.codigo = c.codigo;
update public.notas n set
  maquinas = (select coalesce(jsonb_agg(jsonb_set(m.value,'{items}',(select coalesce(jsonb_agg(i.value || jsonb_build_object('costo', coalesce((s.partidas->'m'->(m.ord::int-1)->(i.ord::int-1)->>'k')::numeric,0))),'[]'::jsonb) from jsonb_array_elements(m.value->'items') with ordinality i(value,ord)) ) order by m.ord),'[]'::jsonb) from jsonb_array_elements(n.maquinas) with ordinality m(value,ord)),
  sueltos = (select coalesce(jsonb_agg(i.value || jsonb_build_object('costo', coalesce((s.partidas->'s'->(i.ord::int-1)->>'k')::numeric,0)) order by i.ord),'[]'::jsonb) from jsonb_array_elements(n.sueltos) with ordinality i(value,ord))
from public.notas_costos s where s.nota_id = n.id;
drop function if exists public.notas_aislar_costos(), public.catalogo_aislar_costo(), public.limpiar_costos(), public._costo_partida(jsonb, jsonb);
-- Las tablas catalogo_costos, notas_costos y el esquema respaldo se conservan; borrarlos a mano cuando ya no hagan falta.
