-- Taller · convertir una ubicación en ítem (por ejemplo, un "tarro" que se cargó como lugar
-- y en realidad es algo que va adentro de una caja).

---------------------------------------------------------------------------
-- convertir_en_item: borra la ubicación (lo que tenía adentro pasa a su padre, igual que al
-- eliminarla) y crea un ítem con el mismo id, nombre y foto, dentro de ese padre.
-- Devuelve la "foto" de borrar_ubicacion, para deshacer con deshacer_convertir_en_item.
---------------------------------------------------------------------------
create or replace function public.convertir_en_item(p_id uuid, p_tipo text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_snap jsonb;
  v_ub   public.ubicaciones;
begin
  if p_tipo is null or p_tipo not in ('herramienta', 'material') then
    raise exception 'Elegí herramienta o material' using errcode = 'invalid_parameter_value';
  end if;

  v_snap := public.borrar_ubicacion(p_id);
  v_ub := jsonb_populate_record(null::public.ubicaciones, v_snap -> 'ubicacion');

  insert into public.items (id, nombre, tipo, cantidad, ubicacion_id, foto_path)
  values (v_ub.id, v_ub.nombre, p_tipo, 1, v_ub.padre_id, v_ub.foto_path);

  return v_snap;
end $$;

---------------------------------------------------------------------------
-- deshacer_convertir_en_item: saca el ítem y vuelve a poner la ubicación como estaba.
---------------------------------------------------------------------------
create or replace function public.deshacer_convertir_en_item(p_snapshot jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := (p_snapshot -> 'ubicacion' ->> 'id')::uuid;
begin
  if v_id is null then
    raise exception 'No hay nada para deshacer' using errcode = 'invalid_parameter_value';
  end if;
  delete from public.items where id = v_id;
  return public.restaurar_ubicacion(p_snapshot);
end $$;

revoke execute on function public.convertir_en_item(uuid, text) from public, anon;
revoke execute on function public.deshacer_convertir_en_item(jsonb) from public, anon;
grant execute on function public.convertir_en_item(uuid, text) to authenticated, service_role;
grant execute on function public.deshacer_convertir_en_item(jsonb) to authenticated, service_role;
