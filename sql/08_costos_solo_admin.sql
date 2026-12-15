-- E0.2 / E0.3: costos solo para administrador + costo_snapshot por partida.
-- Reversible: ver 08_revertir_costos.sql. Respaldo previo en el esquema "respaldo" (no expuesto por la API).

create schema if not exists respaldo;
revoke all on schema respaldo from anon, authenticated;
create table respaldo.catalogo_20261215 as table public.catalogo;
create table respaldo.notas_20261215    as table public.notas;
alter table respaldo.catalogo_20261215 enable row level security;
alter table respaldo.notas_20261215    enable row level security;

-- Tablas de costos: solo administrador (las políticas de lectura/escritura piden es_admin()).
create table public.catalogo_costos (
  codigo text primary key,
  costo  numeric not null default 0,
  actualizado_en timestamptz not null default now()
);
create table public.notas_costos (
  nota_id text primary key,
  partidas jsonb not null default '{}'::jsonb,   -- {"m":[[{"c":codigo,"k":costo},...],...],"s":[{"c":..,"k":..},...]}
  actualizado_en timestamptz not null default now()
);
alter table public.catalogo_costos enable row level security;
alter table public.notas_costos    enable row level security;
create policy catalogo_costos_admin on public.catalogo_costos for all to authenticated using (public.es_admin()) with check (public.es_admin());
create policy notas_costos_admin    on public.notas_costos    for all to authenticated using (public.es_admin()) with check (public.es_admin());
revoke all on public.catalogo_costos, public.notas_costos from anon;
revoke truncate, references, trigger on public.catalogo_costos, public.notas_costos from authenticated;

-- Costo de una partida: el que manda un administrador; si no, el ya guardado para el mismo código; si no, el del catálogo; si no, 0.
create or replace function public._costo_partida(it jsonb, old jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare inc numeric; code text := coalesce(it->>'codigo',''); k numeric;
begin
  if coalesce(it->>'costo','') ~ '^[0-9]+(\.[0-9]+)?$' then inc := (it->>'costo')::numeric; end if;
  if inc is not null and inc > 0 and (public.es_admin() or current_setting('app.migrando', true) = '1') then
    k := inc;
  elsif old is not null and coalesce(old->>'c','') = code then
    k := coalesce((old->>'k')::numeric, 0);
  elsif code <> '' then
    select costo into k from public.catalogo_costos where catalogo_costos.codigo = code;
  end if;
  return jsonb_build_object('c', code, 'k', coalesce(k, 0));
end $$;

create or replace function public.notas_aislar_costos() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare old_snap jsonb; m jsonb; it jsonb; mi int := 0; ii int;
        maq_out jsonb := '[]'::jsonb; items_out jsonb; snap_m jsonb := '[]'::jsonb; snap_row jsonb;
        s_out jsonb := '[]'::jsonb; snap_s jsonb := '[]'::jsonb; p jsonb;
begin
  select partidas into old_snap from public.notas_costos where nota_id = NEW.id;
  old_snap := coalesce(old_snap, '{}'::jsonb);
  for m in select value from jsonb_array_elements(case when jsonb_typeof(NEW.maquinas)='array' then NEW.maquinas else '[]'::jsonb end) loop
    items_out := '[]'::jsonb; snap_row := '[]'::jsonb; ii := 0;
    for it in select value from jsonb_array_elements(case when jsonb_typeof(m->'items')='array' then m->'items' else '[]'::jsonb end) loop
      p := public._costo_partida(it, old_snap->'m'->mi->ii);
      snap_row := snap_row || p;  items_out := items_out || (it - 'costo');  ii := ii + 1;
    end loop;
    maq_out := maq_out || jsonb_build_array(jsonb_set(m, '{items}', items_out, true));
    snap_m := snap_m || jsonb_build_array(snap_row);  mi := mi + 1;
  end loop;
  ii := 0;
  for it in select value from jsonb_array_elements(case when jsonb_typeof(NEW.sueltos)='array' then NEW.sueltos else '[]'::jsonb end) loop
    p := public._costo_partida(it, old_snap->'s'->ii);
    snap_s := snap_s || p;  s_out := s_out || (it - 'costo');  ii := ii + 1;
  end loop;
  NEW.maquinas := maq_out;  NEW.sueltos := s_out;
  insert into public.notas_costos(nota_id, partidas, actualizado_en)
    values (NEW.id, jsonb_build_object('m', snap_m, 's', snap_s), now())
    on conflict (nota_id) do update set partidas = excluded.partidas, actualizado_en = now();
  return NEW;
end $$;

create or replace function public.catalogo_aislar_costo() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if NEW.costo is not null and (public.es_admin() or current_setting('app.migrando', true) = '1') then
    insert into public.catalogo_costos(codigo, costo, actualizado_en) values (NEW.codigo, NEW.costo, now())
      on conflict (codigo) do update set costo = excluded.costo, actualizado_en = now();
  end if;
  NEW.costo := null;
  return NEW;
end $$;

create or replace function public.limpiar_costos() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if TG_TABLE_NAME = 'notas' then delete from public.notas_costos where nota_id = OLD.id;
  else delete from public.catalogo_costos where codigo = OLD.codigo; end if;
  return OLD;
end $$;

revoke execute on function public._costo_partida(jsonb, jsonb), public.notas_aislar_costos(), public.catalogo_aislar_costo(), public.limpiar_costos() from public, anon, authenticated;

alter table public.catalogo alter column costo drop not null;
alter table public.catalogo alter column costo drop default;

-- Pasar lo que ya existe a las tablas nuevas y vaciar las columnas visibles.
select set_config('app.migrando', '1', true);
insert into public.catalogo_costos(codigo, costo) select codigo, coalesce(costo,0) from public.catalogo on conflict do nothing;
create trigger catalogo_aislar_costo before insert or update on public.catalogo for each row execute function public.catalogo_aislar_costo();
create trigger notas_aislar_costos   before insert or update on public.notas    for each row execute function public.notas_aislar_costos();
create trigger notas_limpiar_costos  after delete on public.notas    for each row execute function public.limpiar_costos();
create trigger catalogo_limpiar_costo after delete on public.catalogo for each row execute function public.limpiar_costos();
update public.catalogo set costo = costo;          -- el disparador mueve y vacía
update public.notas set maquinas = maquinas;       -- el disparador crea el snapshot y quita "costo" de las partidas
