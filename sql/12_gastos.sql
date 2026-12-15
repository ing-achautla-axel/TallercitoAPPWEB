-- E5.1 Gastos (solo administrador). Reversible: drop table public.gastos;
create table if not exists public.gastos (
  id text primary key default gen_random_uuid()::text,
  fecha date not null,
  concepto text not null check (char_length(concepto) between 1 and 120),
  categoria text not null default 'Otro' check (char_length(categoria) <= 40),
  monto numeric(12,2) not null check (monto >= 0),
  metodo text not null default 'efectivo' check (metodo in ('efectivo','transferencia','tarjeta')),
  anulado boolean not null default false,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
alter table public.gastos enable row level security;
create policy gastos_admin_select on public.gastos for select to authenticated using (public.es_admin());
create policy gastos_admin_insert on public.gastos for insert to authenticated with check (public.es_admin());
create policy gastos_admin_update on public.gastos for update to authenticated using (public.es_admin()) with check (public.es_admin());
revoke all on public.gastos from anon;
