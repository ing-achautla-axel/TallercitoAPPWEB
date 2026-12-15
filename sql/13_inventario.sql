-- Fase 6 Inventario (solo administrador). Movimientos solo se agregan (sin update ni delete).
-- Reversible: drop table public.ordenes_compra, public.proveedores, public.inventario_mov;
create table if not exists public.inventario_mov (
  id text primary key,
  fecha date not null,
  codigo text not null check (char_length(codigo) between 1 and 40),
  tipo text not null check (tipo in ('conteo','entrada','ajuste')),
  cantidad numeric(12,2) not null check (tipo = 'ajuste' or cantidad >= 0),
  costo_unit numeric(12,2) check (costo_unit is null or costo_unit >= 0),
  proveedor_id text, oc_id text,
  nota text check (nota is null or char_length(nota) <= 200),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create table if not exists public.proveedores (
  id text primary key,
  nombre text not null check (char_length(nombre) between 1 and 80),
  telefono text check (telefono is null or char_length(telefono) <= 30),
  notas text check (notas is null or char_length(notas) <= 300),
  activo boolean not null default true,
  actualizado_en timestamptz not null default now()
);
create table if not exists public.ordenes_compra (
  id text primary key,
  folio text not null,
  fecha date not null,
  proveedor_id text,
  lineas jsonb not null default '[]'::jsonb,
  estado text not null default 'pedida' check (estado in ('pedida','recibida','cancelada')),
  recibida_en date,
  actualizado_en timestamptz not null default now()
);
alter table public.inventario_mov enable row level security;
alter table public.proveedores enable row level security;
alter table public.ordenes_compra enable row level security;
create policy inv_sel on public.inventario_mov for select to authenticated using (public.es_admin());
create policy inv_ins on public.inventario_mov for insert to authenticated with check (public.es_admin());
create policy prov_sel on public.proveedores for select to authenticated using (public.es_admin());
create policy prov_ins on public.proveedores for insert to authenticated with check (public.es_admin());
create policy prov_upd on public.proveedores for update to authenticated using (public.es_admin()) with check (public.es_admin());
create policy oc_sel on public.ordenes_compra for select to authenticated using (public.es_admin());
create policy oc_ins on public.ordenes_compra for insert to authenticated with check (public.es_admin());
create policy oc_upd on public.ordenes_compra for update to authenticated using (public.es_admin()) with check (public.es_admin());
revoke all on public.inventario_mov, public.proveedores, public.ordenes_compra from anon;
