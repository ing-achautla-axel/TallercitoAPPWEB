-- E5.3 Venta de máquinas en abonos (solo administrador). Reversible: drop table public.ventas_maquinas;
create table if not exists public.ventas_maquinas (
  id text primary key,
  fecha date not null,
  cliente_nombre text not null check (char_length(cliente_nombre) between 1 and 80),
  telefono text check (telefono is null or char_length(telefono) <= 30),
  maquina text not null check (char_length(maquina) between 1 and 120),
  precio numeric(12,2) not null check (precio > 0),
  enganche numeric(12,2) not null default 0 check (enganche >= 0),
  num_pagos integer not null check (num_pagos between 1 and 104),
  periodicidad text not null default 'semanal' check (periodicidad in ('semanal','quincenal','mensual')),
  primer_pago date not null,
  pagos jsonb not null default '[]'::jsonb,
  estado text not null default 'activa' check (estado in ('activa','liquidada','cancelada')),
  actualizado_en timestamptz not null default now()
);
alter table public.ventas_maquinas enable row level security;
create policy vm_sel on public.ventas_maquinas for select to authenticated using (public.es_admin());
create policy vm_ins on public.ventas_maquinas for insert to authenticated with check (public.es_admin());
create policy vm_upd on public.ventas_maquinas for update to authenticated using (public.es_admin()) with check (public.es_admin());
revoke all on public.ventas_maquinas from anon;
