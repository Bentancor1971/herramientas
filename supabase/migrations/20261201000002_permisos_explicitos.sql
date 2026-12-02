-- Taller · permisos explícitos para el rol `authenticated`.
--
-- En local Supabase los da solo (privilegios por defecto del esquema public), pero los proyectos
-- nuevos en la nube pueden venir sin "exponer tablas nuevas automáticamente": ahí las tablas y la
-- vista quedan sin GRANT y PostgREST responde "permission denied for view ubicaciones_con_ruta".
-- Con esto no dependemos de esa configuración. RLS sigue decidiendo qué filas ve cada uno.
-- Es idempotente: correrlo de nuevo no cambia nada.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete
  on public.ubicaciones, public.items, public.proyectos, public.proyecto_materiales, public.bajas
  to authenticated, service_role;

grant select on public.ubicaciones_con_ruta to authenticated, service_role;

-- Funciones auxiliares que usan buscar() y los índices (corren como quien llama).
grant execute on function public.f_unaccent(text) to authenticated, service_role;
grant execute on function public.normalizar(text) to authenticated, service_role;

-- RPC de la app (ya tenían grant, se repite por si el proyecto revoca EXECUTE por defecto).
grant execute on function public.borrar_ubicacion(uuid) to authenticated, service_role;
grant execute on function public.restaurar_ubicacion(jsonb) to authenticated, service_role;
grant execute on function public.mover_ubicacion(uuid, uuid) to authenticated, service_role;
grant execute on function public.buscar(text) to authenticated, service_role;
grant execute on function public.sumar_cantidad(uuid, numeric) to authenticated, service_role;
grant execute on function public.importar(jsonb) to authenticated, service_role;
grant execute on function public.dar_de_baja(uuid, text, numeric, text) to authenticated, service_role;
grant execute on function public.anular_baja(uuid) to authenticated, service_role;
grant execute on function public.fijar_material(uuid, uuid, numeric, boolean) to authenticated, service_role;
grant execute on function public.finalizar_proyecto(uuid) to authenticated, service_role;
grant execute on function public.reabrir_proyecto(uuid) to authenticated, service_role;

-- pg_trgm / unaccent viven en el esquema extensions.
grant usage on schema extensions to authenticated, service_role;
