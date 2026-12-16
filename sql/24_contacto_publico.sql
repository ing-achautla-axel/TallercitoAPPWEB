-- Fase 8: contacto público para el sitio web (solo campos públicos de config).
create or replace function public.contacto_publico()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'telefono', c.telefono, 'direccion', c.direccion,
    'horario', c.ajustes->'negocio'->>'horario',
    'facebook', c.ajustes->'negocio'->>'facebook',
    'maps', c.ajustes->'negocio'->>'maps',
    'sitio', c.ajustes->'negocio'->>'sitio')
  from public.config c where c.id = 'app';
$$;
revoke all on function public.contacto_publico() from public;
grant execute on function public.contacto_publico() to anon, authenticated;
-- reversa: drop function public.contacto_publico();
