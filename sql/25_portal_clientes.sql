-- 25 · Portal del cliente "Mi Taller"
-- Los clientes NO son usuarios de Supabase Auth ni tienen fila en perfiles: por eso es_miembro(),
-- es_editor() y es_admin() siempre les dan falso y ninguna política del personal los deja pasar.
-- El cliente entra con teléfono + PIN; recibe un token de sesión (se guarda solo su hash) y todo lo
-- que ve o escribe pasa por funciones SECURITY DEFINER que filtran por SU cliente_id.
-- Revertir: ver el bloque REVERTIR al final.

-- ───────────── Columnas nuevas ─────────────
alter table public.clientes add column if not exists nivel text not null default 'general'
  check (nivel in ('general','frecuente','selecto'));            -- interno, aún sin uso
alter table public.catalogo add column if not exists compatibles text[] not null default '{}'
  check (cardinality(compatibles) <= 40);                         -- "Singer 4423", "Brother" …

-- ───────────── Tablas ─────────────
create table if not exists public.portal_accesos (
  cliente_id    text primary key references public.clientes(id) on delete cascade,
  telefono      text not null unique check (telefono ~ '^[0-9]{10}$'),
  pin_hash      text not null,
  activo        boolean not null default true,
  creado_por    uuid,
  creado_en     timestamptz not null default now(),
  ultimo_acceso timestamptz
);
create table if not exists public.portal_sesiones (
  token_hash text primary key,
  cliente_id text not null references public.portal_accesos(cliente_id) on delete cascade,
  creado_en  timestamptz not null default now(),
  expira     timestamptz not null,
  visto_en   timestamptz
);
create index if not exists portal_sesiones_cliente on public.portal_sesiones(cliente_id);
create table if not exists public.portal_intentos (     -- intentos fallidos por teléfono (exista o no)
  telefono text primary key,
  n        int not null default 0,
  desde    timestamptz not null default now()
);
create table if not exists public.avisos (
  id         bigint generated always as identity primary key,
  tipo       text not null default 'producto' check (tipo in ('cierre','producto','promocion','recordatorio')),
  titulo     text not null check (char_length(titulo) between 1 and 80),
  cuerpo     text not null default '' check (char_length(cuerpo) <= 600),
  imagen     text check (imagen is null or (imagen ~ '^https://' and char_length(imagen) <= 400)),
  enlace     text check (enlace is null or (enlace ~ '^https://' and char_length(enlace) <= 400)),
  desde      date not null default current_date,
  hasta      date,
  audiencia  text not null default 'todos' check (audiencia in ('todos','etiqueta','cliente')),
  etiqueta   text check (etiqueta is null or char_length(etiqueta) <= 40),
  cliente_id text references public.clientes(id) on delete cascade,
  en_portal  boolean not null default true,
  en_sitio   boolean not null default false,
  en_qr      boolean not null default false,
  activo     boolean not null default true,
  creado_por uuid default auth.uid(),
  creado_en  timestamptz not null default now(),
  check (hasta is null or hasta >= desde),
  check (audiencia <> 'etiqueta' or etiqueta is not null),
  check (audiencia <> 'cliente' or cliente_id is not null)
);
create table if not exists public.avisos_leidos (
  aviso_id   bigint references public.avisos(id) on delete cascade,
  cliente_id text references public.clientes(id) on delete cascade,
  leido_en   timestamptz not null default now(),
  primary key (aviso_id, cliente_id)
);
create table if not exists public.contenidos (
  id          bigint generated always as identity primary key,
  titulo      text not null check (char_length(titulo) between 1 and 100),
  url         text not null check (url ~ '^https://' and char_length(url) <= 400),
  plataforma  text not null default 'otro' check (plataforma in ('youtube','tiktok','facebook','otro')),
  portada     text check (portada is null or (portada ~ '^https://' and char_length(portada) <= 400)),
  descripcion text not null default '' check (char_length(descripcion) <= 300),
  marcas      text[] not null default '{}' check (cardinality(marcas) <= 20),
  orden       int not null default 0,
  publicado   boolean not null default true,
  creado_en   timestamptz not null default now()
);
create table if not exists public.portal_favoritos (
  cliente_id text references public.clientes(id) on delete cascade,
  codigo     text references public.catalogo(codigo) on delete cascade,
  creado_en  timestamptz not null default now(),
  primary key (cliente_id, codigo)
);
create table if not exists public.portal_sugerencias (
  id         bigint generated always as identity primary key,
  cliente_id text not null references public.clientes(id) on delete cascade,
  texto      text not null check (char_length(texto) between 1 and 500),
  leida      boolean not null default false,
  creado_en  timestamptz not null default now()
);
create index if not exists portal_sugerencias_cliente on public.portal_sugerencias(cliente_id, creado_en);

-- ───────────── RLS: el personal ve; los clientes nunca tocan tablas ─────────────
alter table public.portal_accesos     enable row level security;
alter table public.portal_sesiones    enable row level security;
alter table public.portal_intentos    enable row level security;
alter table public.avisos             enable row level security;
alter table public.avisos_leidos      enable row level security;
alter table public.contenidos         enable row level security;
alter table public.portal_favoritos   enable row level security;
alter table public.portal_sugerencias enable row level security;

revoke all on public.portal_accesos, public.portal_sesiones, public.portal_intentos,
  public.avisos, public.avisos_leidos, public.contenidos, public.portal_favoritos, public.portal_sugerencias
  from anon, public;
revoke all on public.portal_accesos, public.portal_sesiones, public.portal_intentos from authenticated;

drop policy if exists avisos_admin on public.avisos;
create policy avisos_admin on public.avisos for all to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists avisos_ver on public.avisos;
create policy avisos_ver on public.avisos for select to authenticated using (public.es_miembro());
drop policy if exists avisos_leidos_admin on public.avisos_leidos;
create policy avisos_leidos_admin on public.avisos_leidos for select to authenticated using (public.es_admin());
drop policy if exists contenidos_admin on public.contenidos;
create policy contenidos_admin on public.contenidos for all to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists contenidos_ver on public.contenidos;
create policy contenidos_ver on public.contenidos for select to authenticated using (public.es_miembro());
drop policy if exists favoritos_admin on public.portal_favoritos;
create policy favoritos_admin on public.portal_favoritos for select to authenticated using (public.es_admin());
drop policy if exists sugerencias_admin_sel on public.portal_sugerencias;
create policy sugerencias_admin_sel on public.portal_sugerencias for select to authenticated using (public.es_admin());
drop policy if exists sugerencias_admin_upd on public.portal_sugerencias;
create policy sugerencias_admin_upd on public.portal_sugerencias for update to authenticated using (public.es_admin()) with check (public.es_admin());

-- ───────────── Ayudantes (sin permiso para nadie de fuera) ─────────────
create or replace function public._tel10(p text) returns text
language sql immutable set search_path to 'public' as $$
  select nullif(right(regexp_replace(coalesce(p,''), '[^0-9]', '', 'g'), 10), '') $$;

create or replace function public._pin_debil(p text, tel text) returns boolean
language sql immutable set search_path to 'public' as $$
  select p ~ '^(\d)\1{5}$'                                   -- 111111
      or '01234567890123' like '%' || p || '%'               -- 123456, 345678 …
      or '98765432109876' like '%' || p || '%'               -- 654321 …
      or p ~ '^(\d\d)\1\1$' or p ~ '^(\d\d\d)\1$'            -- 121212, 123123
      or p ~ '^(\d)\1(\d)\2(\d)\3$'                          -- 112233
      or p = reverse(p)                                      -- 123321
      or (tel is not null and (right(tel, 6) = p or left(tel, 6) = p or substr(tel, 3, 6) = p)) $$;

create or replace function public._pin_nuevo(tel text) returns text
language plpgsql volatile set search_path to 'public' as $$
declare p text;
begin
  loop
    p := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
    exit when not public._pin_debil(p, tel);
  end loop;
  return p;
end $$;

-- Devuelve el cliente_id de una sesión válida, o null.
create or replace function public._portal_cliente(p_sesion text) returns text
language plpgsql volatile security definer set search_path to 'public' as $$
declare s public.portal_sesiones; ok boolean;
begin
  if p_sesion is null or p_sesion !~ '^[A-Za-z0-9_-]{43}$' then return null; end if;
  select * into s from public.portal_sesiones
   where token_hash = encode(extensions.digest(p_sesion, 'sha256'), 'hex') and expira > now();
  if not found then return null; end if;
  select activo into ok from public.portal_accesos where cliente_id = s.cliente_id;
  if not coalesce(ok, false) then return null; end if;
  if s.visto_en is null or s.visto_en < now() - interval '1 hour' then
    update public.portal_sesiones set visto_en = now() where token_hash = s.token_hash;
    update public.portal_accesos set ultimo_acceso = now() where cliente_id = s.cliente_id;
  end if;
  return s.cliente_id;
end $$;

-- Estado de una nota como lo entiende el cliente (mismo criterio que seguimiento_qr).
create or replace function public._estado_cliente(n public.notas) returns jsonb
language sql stable set search_path to 'public' as $$
  select jsonb_build_object(
    'estado', case
       when n.estado = 'entregado' and n.garantia_dias > 0 and n.entregado_en is not null then
         case when current_date <= n.entregado_en + n.garantia_dias then 'garantia_vigente' else 'garantia_vencida' end
       when n.estado = 'entregado' then 'entregada'
       when n.etapa is not null and n.etapa <> 'proceso' then 'lista'
       else 'proceso' end,
    'garantia_vence', case when n.estado = 'entregado' and n.garantia_dias > 0 and n.entregado_en is not null
                           then n.entregado_en + n.garantia_dias end) $$;

-- ───────────── Funciones del personal ─────────────
create or replace function public.portal_activar(p_cliente_id text) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
declare c public.clientes; tel text; pin text; otro text;
begin
  if not public.es_admin() then return jsonb_build_object('ok', false, 'error', 'sin_permiso'); end if;
  select * into c from public.clientes where id = p_cliente_id;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_existe'); end if;
  tel := public._tel10(c.telefono);
  if tel is null or length(tel) <> 10 then return jsonb_build_object('ok', false, 'error', 'sin_telefono'); end if;
  select cliente_id into otro from public.portal_accesos where telefono = tel and cliente_id <> c.id;
  if found then return jsonb_build_object('ok', false, 'error', 'telefono_en_uso', 'cliente_id', otro); end if;
  pin := public._pin_nuevo(tel);
  insert into public.portal_accesos(cliente_id, telefono, pin_hash, activo, creado_por)
    values (c.id, tel, extensions.crypt(pin, extensions.gen_salt('bf', 8)), true, auth.uid())
    on conflict (cliente_id) do update set telefono = excluded.telefono, pin_hash = excluded.pin_hash,
      activo = true, creado_por = excluded.creado_por, creado_en = now();
  delete from public.portal_sesiones where cliente_id = c.id;
  delete from public.portal_intentos where telefono = tel;
  insert into public.bitacora_admin(quien, accion, detalle)
    values (auth.uid(), 'portal_activar', jsonb_build_object('cliente_id', c.id));
  return jsonb_build_object('ok', true, 'pin', pin, 'telefono', tel, 'nombre', split_part(btrim(c.nombre), ' ', 1));
end $$;

create or replace function public.portal_desactivar(p_cliente_id text) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
begin
  if not public.es_admin() then return jsonb_build_object('ok', false, 'error', 'sin_permiso'); end if;
  update public.portal_accesos set activo = false where cliente_id = p_cliente_id;
  delete from public.portal_sesiones where cliente_id = p_cliente_id;
  insert into public.bitacora_admin(quien, accion, detalle)
    values (auth.uid(), 'portal_desactivar', jsonb_build_object('cliente_id', p_cliente_id));
  return jsonb_build_object('ok', true);
end $$;

-- Lista para la app: qué clientes tienen portal y cuándo entraron (sin PIN ni hash).
create or replace function public.portal_estados() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select case when public.es_miembro() then coalesce(jsonb_object_agg(cliente_id,
    jsonb_build_object('activo', activo, 'ultimo_acceso', ultimo_acceso, 'creado_en', creado_en)), '{}'::jsonb) end
  from public.portal_accesos $$;

-- ───────────── Funciones del cliente ─────────────
create or replace function public.portal_login(p_tel text, p_pin text) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
declare tel text := public._tel10(p_tel); a public.portal_accesos; i public.portal_intentos;
        tok text; nom text; bueno boolean := false;
begin
  if tel is null or length(tel) <> 10 then return jsonb_build_object('ok', false); end if;
  select * into i from public.portal_intentos where telefono = tel;
  if found and i.n >= 5 and i.desde > now() - interval '15 minutes' then
    return jsonb_build_object('ok', false, 'bloqueado', true,
      'minutos', ceil(extract(epoch from (i.desde + interval '15 minutes' - now())) / 60));
  end if;
  select * into a from public.portal_accesos where telefono = tel and activo;
  if found and coalesce(p_pin, '') ~ '^[0-9]{6}$' then
    bueno := a.pin_hash = extensions.crypt(p_pin, a.pin_hash);
  else
    perform extensions.crypt('000000', '$2a$08$abcdefghijklmnopqrstuu');   -- mismo tiempo exista o no
  end if;
  if not bueno then
    insert into public.portal_intentos(telefono, n, desde) values (tel, 1, now())
      on conflict (telefono) do update set
        n = case when portal_intentos.desde < now() - interval '15 minutes' then 1 else portal_intentos.n + 1 end,
        desde = case when portal_intentos.desde < now() - interval '15 minutes' then now() else portal_intentos.desde end;
    return jsonb_build_object('ok', false);
  end if;
  delete from public.portal_intentos where telefono = tel;
  tok := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  insert into public.portal_sesiones(token_hash, cliente_id, expira)
    values (encode(extensions.digest(tok, 'sha256'), 'hex'), a.cliente_id, now() + interval '30 days');
  delete from public.portal_sesiones where cliente_id = a.cliente_id and token_hash not in
    (select token_hash from public.portal_sesiones where cliente_id = a.cliente_id order by creado_en desc limit 5);
  delete from public.portal_sesiones where expira < now();
  update public.portal_accesos set ultimo_acceso = now() where cliente_id = a.cliente_id;
  select split_part(btrim(nombre), ' ', 1) into nom from public.clientes where id = a.cliente_id;
  return jsonb_build_object('ok', true, 'sesion', tok, 'nombre', nom);
end $$;

create or replace function public.portal_salir(p_sesion text) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
begin
  if p_sesion ~ '^[A-Za-z0-9_-]{43}$' then
    delete from public.portal_sesiones where token_hash = encode(extensions.digest(p_sesion, 'sha256'), 'hex');
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Todo lo del cliente en una sola llamada: perfil, máquinas, notas, avisos y contacto.
create or replace function public.portal_datos(p_sesion text) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
declare cid text := public._portal_cliente(p_sesion); c public.clientes; cfg public.config;
begin
  if cid is null then return jsonb_build_object('ok', false, 'sesion', false); end if;
  select * into c from public.clientes where id = cid;
  select * into cfg from public.config where id = 'app';
  return jsonb_build_object('ok', true,
    'cliente', jsonb_build_object('nombre', c.nombre, 'telefono', public._tel10(c.telefono),
       'desde', extract(year from c.creado_en)),
    'maquinas', (select coalesce(jsonb_agg(jsonb_build_object('marca', m->>'marca', 'modelo', m->>'modelo')), '[]'::jsonb)
                   from jsonb_array_elements(case when jsonb_typeof(c.maquinas) = 'array' then c.maquinas else '[]'::jsonb end) m),
    'notas', (select coalesce(jsonb_agg(x order by x->>'fecha' desc, x->>'folio' desc), '[]'::jsonb) from (
       select jsonb_build_object('folio', n.folio, 'fecha', n.fecha, 'etapa', n.etapa,
         'entrega_fecha', n.entrega_fecha, 'entregado_en', n.entregado_en, 'garantia_dias', n.garantia_dias,
         'qr', case when n.qr_revocado then null else n.qr_token end,
         'total', n.total,
         'pagado', coalesce((select sum((p->>'monto')::numeric) from jsonb_array_elements(n.pagos) p), 0),
         'maquinas', (select coalesce(jsonb_agg(jsonb_build_object('marca', m->>'marca', 'modelo', m->>'modelo',
             'items', (select coalesce(jsonb_agg(jsonb_build_object('desc', i->>'desc', 'cant', i->'cant', 'precio', i->'precio')), '[]'::jsonb)
                        from jsonb_array_elements(case when jsonb_typeof(m->'items') = 'array' then m->'items' else '[]'::jsonb end) i))), '[]'::jsonb)
             from jsonb_array_elements(case when jsonb_typeof(n.maquinas) = 'array' then n.maquinas else '[]'::jsonb end) m),
         'sueltos', (select coalesce(jsonb_agg(jsonb_build_object('desc', i->>'desc', 'cant', i->'cant', 'precio', i->'precio')), '[]'::jsonb)
             from jsonb_array_elements(case when jsonb_typeof(n.sueltos) = 'array' then n.sueltos else '[]'::jsonb end) i)
       ) || public._estado_cliente(n) x
       from public.notas n where n.cliente_id = cid) t),
    'avisos', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'titulo', a.titulo, 'cuerpo', a.cuerpo,
         'imagen', a.imagen, 'enlace', a.enlace, 'desde', a.desde, 'hasta', a.hasta,
         'leido', exists (select 1 from public.avisos_leidos l where l.aviso_id = a.id and l.cliente_id = cid))
         order by a.desde desc, a.id desc), '[]'::jsonb)
       from public.avisos a
       where a.activo and a.en_portal and a.desde <= current_date and (a.hasta is null or a.hasta >= current_date)
         and (a.audiencia = 'todos' or (a.audiencia = 'cliente' and a.cliente_id = cid)
              or (a.audiencia = 'etiqueta' and a.etiqueta = any (coalesce(c.etiquetas, '{}'))))),
    'negocio', public.contacto_publico(),
    'mantenimiento_meses', coalesce((cfg.ajustes->'portal'->>'mantenimiento_meses')::int, 12));
end $$;

create or replace function public.portal_catalogo(p_sesion text) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
declare cid text := public._portal_cliente(p_sesion);
begin
  if cid is null then return jsonb_build_object('ok', false, 'sesion', false); end if;
  return jsonb_build_object('ok', true, 'items', (select coalesce(jsonb_agg(jsonb_build_object(
      'codigo', k.codigo, 'tipo', k.tipo, 'descripcion', k.descripcion, 'precio', k.precio, 'foto', k.foto,
      'compatibles', k.compatibles,
      'fav', exists (select 1 from public.portal_favoritos f where f.cliente_id = cid and f.codigo = k.codigo))
      order by k.tipo desc, k.descripcion), '[]'::jsonb)
    from public.catalogo k where k.tipo in ('S','A','R')));
end $$;

create or replace function public.portal_contenidos(p_sesion text) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
begin
  if public._portal_cliente(p_sesion) is null then return jsonb_build_object('ok', false, 'sesion', false); end if;
  return jsonb_build_object('ok', true, 'items', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'titulo', titulo, 'url', url, 'plataforma', plataforma, 'portada', portada,
      'descripcion', descripcion, 'marcas', marcas) order by orden, creado_en desc), '[]'::jsonb)
    from public.contenidos where publicado));
end $$;

create or replace function public.portal_favorito(p_sesion text, p_codigo text, p_si boolean) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
declare cid text := public._portal_cliente(p_sesion);
begin
  if cid is null then return jsonb_build_object('ok', false, 'sesion', false); end if;
  if p_si then
    if (select count(*) from public.portal_favoritos where cliente_id = cid) >= 200 then
      return jsonb_build_object('ok', false, 'error', 'limite'); end if;
    insert into public.portal_favoritos(cliente_id, codigo)
      select cid, codigo from public.catalogo where codigo = p_codigo and tipo in ('S','A','R')
      on conflict do nothing;
  else
    delete from public.portal_favoritos where cliente_id = cid and codigo = p_codigo;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.portal_sugerencia(p_sesion text, p_texto text) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
declare cid text := public._portal_cliente(p_sesion); t text := btrim(left(coalesce(p_texto, ''), 500));
begin
  if cid is null then return jsonb_build_object('ok', false, 'sesion', false); end if;
  if t = '' then return jsonb_build_object('ok', false, 'error', 'vacio'); end if;
  if (select count(*) from public.portal_sugerencias where cliente_id = cid and creado_en > now() - interval '1 day') >= 5 then
    return jsonb_build_object('ok', false, 'error', 'limite'); end if;
  insert into public.portal_sugerencias(cliente_id, texto) values (cid, t);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.portal_aviso_leido(p_sesion text, p_aviso bigint) returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
declare cid text := public._portal_cliente(p_sesion);
begin
  if cid is null then return jsonb_build_object('ok', false, 'sesion', false); end if;
  insert into public.avisos_leidos(aviso_id, cliente_id)
    select id, cid from public.avisos where id = p_aviso on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- Avisos para todos, para el sitio o la página del QR (sin sesión).
create or replace function public.avisos_publicos(p_lugar text) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'titulo', titulo, 'cuerpo', cuerpo,
      'imagen', imagen, 'enlace', enlace, 'hasta', hasta) order by desde desc, id desc), '[]'::jsonb)
  from public.avisos
  where activo and audiencia = 'todos' and desde <= current_date and (hasta is null or hasta >= current_date)
    and ((p_lugar = 'sitio' and en_sitio) or (p_lugar = 'qr' and en_qr)) $$;

-- ───────────── Permisos de ejecución ─────────────
revoke all on function public._tel10(text), public._pin_debil(text, text), public._pin_nuevo(text),
  public._portal_cliente(text), public._estado_cliente(public.notas),
  public.portal_activar(text), public.portal_desactivar(text), public.portal_estados(),
  public.portal_login(text, text), public.portal_salir(text), public.portal_datos(text),
  public.portal_catalogo(text), public.portal_contenidos(text), public.portal_favorito(text, text, boolean),
  public.portal_sugerencia(text, text), public.portal_aviso_leido(text, bigint), public.avisos_publicos(text)
  from public, anon, authenticated;
grant execute on function public.portal_activar(text), public.portal_desactivar(text), public.portal_estados()
  to authenticated;
grant execute on function public.portal_login(text, text), public.portal_salir(text), public.portal_datos(text),
  public.portal_catalogo(text), public.portal_contenidos(text), public.portal_favorito(text, text, boolean),
  public.portal_sugerencia(text, text), public.portal_aviso_leido(text, bigint), public.avisos_publicos(text)
  to anon, authenticated;

-- Limpieza diaria de sesiones vencidas e intentos viejos (pg_cron ya está activo).
select cron.unschedule(jobid) from cron.job where jobname = 'portal_limpieza';
select cron.schedule('portal_limpieza', '17 9 * * *', $$
  delete from public.portal_sesiones where expira < now();
  delete from public.portal_intentos where desde < now() - interval '1 day';
$$);

/* REVERTIR
select cron.unschedule('portal_limpieza');
drop function if exists public.avisos_publicos(text), public.portal_aviso_leido(text, bigint),
  public.portal_sugerencia(text, text), public.portal_favorito(text, text, boolean), public.portal_contenidos(text),
  public.portal_catalogo(text), public.portal_datos(text), public.portal_salir(text), public.portal_login(text, text),
  public.portal_estados(), public.portal_desactivar(text), public.portal_activar(text),
  public._estado_cliente(public.notas), public._portal_cliente(text), public._pin_nuevo(text),
  public._pin_debil(text, text), public._tel10(text);
drop table if exists public.portal_sugerencias, public.portal_favoritos, public.contenidos, public.avisos_leidos,
  public.avisos, public.portal_intentos, public.portal_sesiones, public.portal_accesos;
alter table public.catalogo drop column if exists compatibles;
alter table public.clientes drop column if exists nivel;
*/
