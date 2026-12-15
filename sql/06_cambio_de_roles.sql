-- CORRER SOLO DESPUÉS de publicar la app nueva (la app anterior no conoce el rol operador:
-- si se corre antes, Chalán y Samuel quedarían sin poder editar en la app vieja).
-- Jefe y Axel: administradores. Chalán y Samuel: operadores. Patrona: lector.
update public.perfiles set rol = 'admin'    where email in ('jefe@tallercito.app', 'admin.axel@tallercito.app');
update public.perfiles set rol = 'operador' where email in ('chalan@tallercito.app', 'samu@tallercito.app');
update public.perfiles set rol = 'lector'   where email = 'patrona@tallercito.app';
select email, nombre, rol from public.perfiles order by rol, nombre;
