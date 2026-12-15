-- E0.1: la vista config_publica no la usa ni la app ni el sitio; era SECURITY DEFINER.
-- Migracion aplicada: e0_1_quitar_vista_config_publica
-- Reversa:
--   create view public.config_publica with (security_invoker = false) as select id, telefono from public.config where id = 'app';
--   grant select on public.config_publica to anon, authenticated;
drop view if exists public.config_publica;
