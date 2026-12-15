-- E3.2 QR vivo + garantía. Reversible (ver final).
alter table public.notas add column if not exists qr_token text;
alter table public.notas add column if not exists qr_revocado boolean not null default false;
alter table public.notas add column if not exists garantia_dias integer not null default 0 check (garantia_dias between 0 and 1095);
create unique index if not exists notas_qr_token_uq on public.notas(qr_token) where qr_token is not null;
alter table public.notas add constraint notas_qr_token_formato check (qr_token is null or qr_token ~ '^[A-Za-z0-9_-]{24,64}$');

-- Solo un administrador puede cambiar o revocar el enlace una vez creado.
create or replace function public.notas_proteger_qr() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and not public.es_admin() then
    if old.qr_token is not null then new.qr_token := old.qr_token; end if;
    new.qr_revocado := old.qr_revocado;
  elsif tg_op = 'INSERT' and not public.es_admin() then
    new.qr_revocado := false;
  end if;
  return new;
end $$;
revoke execute on function public.notas_proteger_qr() from public, anon, authenticated;
drop trigger if exists notas_proteger_qr on public.notas;
create trigger notas_proteger_qr before insert or update on public.notas for each row execute function public.notas_proteger_qr();

-- Consulta pública por token: sin costos, sin teléfono completo, solo nombre de pila.
create or replace function public.seguimiento_qr(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n public.notas; et jsonb; nom text; est text; venc date; resto numeric; pag numeric; fin text;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{24,64}$' then return jsonb_build_object('ok', false); end if;
  select * into n from public.notas where qr_token = p_token;
  if not found or n.qr_revocado then return jsonb_build_object('ok', false); end if;
  select ajustes->'etapas' into et from public.config limit 1;
  pag := coalesce((select sum((p->>'monto')::numeric) from jsonb_array_elements(n.pagos) p), 0);
  resto := greatest(0, n.total - pag);
  if n.estado = 'entregado' then
    if n.garantia_dias > 0 and n.entregado_en is not null then
      venc := n.entregado_en + n.garantia_dias;
      est := case when current_date <= venc then 'garantia_vigente' else 'garantia_vencida' end;
    else est := 'entregada'; end if;
  else
    est := case when n.etapa is not null and n.etapa <> 'proceso' then 'lista' else 'proceso' end;
  end if;
  nom := split_part(btrim(n.cliente_nombre), ' ', 1);
  return jsonb_build_object('ok', true, 'folio', n.folio, 'fecha', n.fecha, 'cliente', nom, 'estado', est,
    'etapa', n.etapa, 'etapas', et, 'entrega_fecha', n.entrega_fecha, 'entregado_en', n.entregado_en,
    'garantia_dias', n.garantia_dias, 'garantia_vence', venc, 'hoy', current_date,
    'maquinas', (select coalesce(jsonb_agg(jsonb_build_object('marca', m->>'marca', 'modelo', m->>'modelo',
        'items', (select coalesce(jsonb_agg(jsonb_build_object('desc', i->>'desc', 'cant', i->'cant', 'precio', i->'precio')), '[]'::jsonb) from jsonb_array_elements(m->'items') i))), '[]'::jsonb) from jsonb_array_elements(n.maquinas) m),
    'sueltos', (select coalesce(jsonb_agg(jsonb_build_object('desc', i->>'desc', 'cant', i->'cant', 'precio', i->'precio')), '[]'::jsonb) from jsonb_array_elements(n.sueltos) i),
    'total', n.total, 'pagado', pag, 'resta', resto, 'obs', n.obs);
end $$;
revoke execute on function public.seguimiento_qr(text) from public;
grant execute on function public.seguimiento_qr(text) to anon, authenticated;
-- Revertir: drop function seguimiento_qr(text); drop trigger notas_proteger_qr on notas; drop function notas_proteger_qr();
--   alter table notas drop column qr_token, drop column qr_revocado, drop column garantia_dias;
