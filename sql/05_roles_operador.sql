-- YA APLICADO el 14-dic-2026 (migración "roles_operador_aditivo"). Se guarda como registro.
-- Agrega el rol operador sin cambiar a nadie de rol.
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('admin','operador','lector'));

create or replace function public.es_editor() returns boolean language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from public.perfiles where id = auth.uid() and rol in ('admin','operador')); $$;
revoke execute on function public.es_editor() from public, anon;
grant execute on function public.es_editor() to authenticated;

-- folios: ahora los puede pedir un editor (admin u operador)
-- notas y clientes: el operador crea y edita, no borra. Catálogo y datos del taller: solo admin.
