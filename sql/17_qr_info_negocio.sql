-- Decision del dueno (15-dic-2026): el QR no se revoca y la pagina de seguimiento muestra tambien la informacion del negocio
-- (telefono, direccion, horario, sitio web y Facebook). Migracion aplicada: e3_2_qr_info_negocio.
-- Reversa: volver a crear seguimiento_qr sin la llave 'negocio' (definicion anterior en sql/11_qr_seguimiento_y_garantia.sql).
create or replace function public.seguimiento_qr(p_token text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare n public.notas; et jsonb; nom text; est text; venc date; resto numeric; pag numeric; cfg public.config;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{24,64}$' then return jsonb_build_object('ok', false); end if;
  select * into n from public.notas where qr_token = p_token;
  if not found or n.qr_revocado then return jsonb_build_object('ok', false); end if;
  select * into cfg from public.config where id = 'app' limit 1;
  et := cfg.ajustes->'etapas';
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
    'total', n.total, 'pagado', pag, 'resta', resto, 'obs', n.obs,
    'negocio', jsonb_build_object('telefono', cfg.telefono, 'direccion', cfg.direccion,
      'sitio', nullif(cfg.ajustes->'negocio'->>'sitio', ''), 'facebook', nullif(cfg.ajustes->'negocio'->>'facebook', ''),
      'horario', coalesce(nullif(cfg.ajustes->'negocio'->>'horario', ''), 'Lunes a viernes de 8:00 a.m. a 6:00 p.m.')));
end $function$;
