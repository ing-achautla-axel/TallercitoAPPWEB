-- YA APLICADO el 15-dic-2026 (migración "crm_clientes_etiquetas_contactos"). Aditivo: la app anterior ignora las columnas nuevas.
alter table public.clientes add column if not exists tipo text not null default 'cliente';
alter table public.clientes add column if not exists etiquetas text[] not null default '{}';
alter table public.clientes add column if not exists contactos jsonb not null default '[]'::jsonb;
alter table public.clientes add constraint clientes_tipo_check check (tipo in ('cliente','prospecto'));
