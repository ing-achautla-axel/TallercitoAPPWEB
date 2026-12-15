-- E1.5 Tiempo real. Aplicada como migración e1_5_realtime_publicacion.
-- Reversa (una por tabla): alter publication supabase_realtime drop table public.<tabla>;
alter publication supabase_realtime add table public.clientes, public.catalogo, public.notas, public.config, public.gastos, public.ventas_maquinas, public.inventario_mov, public.proveedores, public.ordenes_compra, public.catalogo_costos, public.notas_costos;
