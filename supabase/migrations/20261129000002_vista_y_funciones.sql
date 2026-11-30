-- Taller · vista con rutas y funciones rpc (borrar, restaurar, mover, buscar).
-- Todo corre como el usuario que llama (security invoker), así RLS sigue aplicando.

---------------------------------------------------------------------------
-- Vista: cada ubicación con su ruta completa, profundidad y conteos.
---------------------------------------------------------------------------
create view public.ubicaciones_con_ruta
with (security_invoker = true)
as
with recursive arbol as (
  select
    u.id, u.owner_id, u.nombre, u.padre_id, u.foto_path, u.creado_en, u.actualizado_en,
    array[u.nombre] as ruta_nombres,
    array[u.id]     as ruta_ids,
    0               as profundidad
  from public.ubicaciones u
  where u.padre_id is null
  union all
  select
    h.id, h.owner_id, h.nombre, h.padre_id, h.foto_path, h.creado_en, h.actualizado_en,
    a.ruta_nombres || h.nombre,
    a.ruta_ids || h.id,
    a.profundidad + 1
  from public.ubicaciones h
  join arbol a on h.padre_id = a.id
  where not h.id = any (a.ruta_ids)
)
select
  a.id,
  a.owner_id,
  a.nombre,
  a.padre_id,
  a.foto_path,
  a.creado_en,
  a.actualizado_en,
  array_to_string(a.ruta_nombres, ' › ') as ruta,
  a.ruta_nombres,
  a.ruta_ids,
  a.profundidad,
  (select count(*) from public.ubicaciones c where c.padre_id = a.id)::int as sububicaciones,
  (select count(*) from public.items i where i.ubicacion_id = a.id)::int as items_directos,
  (select count(*)
     from public.items i
     join arbol d on d.id = i.ubicacion_id
    where a.id = any (d.ruta_ids))::int as items_total
from arbol a;

comment on view public.ubicaciones_con_ruta is
  'Ubicaciones con ruta completa ("Taller › Estantería metálica › Estante 1"), profundidad y '
  'cantidad de ítems (items_total incluye las sububicaciones). Respeta RLS.';

---------------------------------------------------------------------------
-- borrar_ubicacion: pasa ítems y sububicaciones al padre y la borra.
-- Devuelve lo necesario para deshacer con restaurar_ubicacion.
---------------------------------------------------------------------------
create or replace function public.borrar_ubicacion(p_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ub    public.ubicaciones;
  v_items uuid[];
  v_hijos uuid[];
begin
  select * into v_ub from public.ubicaciones where id = p_id for update;
  if not found then
    raise exception 'Esa ubicación no existe' using errcode = 'no_data_found';
  end if;

  select coalesce(array_agg(id), '{}') into v_items from public.items where ubicacion_id = p_id;
  select coalesce(array_agg(id), '{}') into v_hijos from public.ubicaciones where padre_id = p_id;

  update public.items set ubicacion_id = v_ub.padre_id where ubicacion_id = p_id;
  update public.ubicaciones set padre_id = v_ub.padre_id where padre_id = p_id;
  delete from public.ubicaciones where id = p_id;

  return jsonb_build_object(
    'ubicacion', to_jsonb(v_ub),
    'items', to_jsonb(v_items),
    'hijos', to_jsonb(v_hijos)
  );
end $$;

---------------------------------------------------------------------------
-- restaurar_ubicacion: deshace borrar_ubicacion con lo que devolvió.
-- Solo devuelve a su lugar lo que sigue en el padre (si lo moviste después, queda donde está).
---------------------------------------------------------------------------
create or replace function public.restaurar_ubicacion(p_snapshot jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ub    public.ubicaciones;
  v_padre uuid;
begin
  v_ub := jsonb_populate_record(null::public.ubicaciones, p_snapshot -> 'ubicacion');
  if v_ub.id is null then
    raise exception 'No hay nada para restaurar' using errcode = 'invalid_parameter_value';
  end if;

  -- Si el padre se borró mientras tanto, vuelve a la raíz.
  select id into v_padre from public.ubicaciones where id = v_ub.padre_id;

  insert into public.ubicaciones (id, owner_id, nombre, padre_id, foto_path, creado_en)
  values (v_ub.id, (select auth.uid()), v_ub.nombre, v_padre, v_ub.foto_path, v_ub.creado_en);

  update public.items
     set ubicacion_id = v_ub.id
   where id in (select jsonb_array_elements_text(p_snapshot -> 'items')::uuid)
     and ubicacion_id is not distinct from v_ub.padre_id;

  update public.ubicaciones
     set padre_id = v_ub.id
   where id in (select jsonb_array_elements_text(p_snapshot -> 'hijos')::uuid)
     and padre_id is not distinct from v_ub.padre_id;

  return v_ub.id;
end $$;

---------------------------------------------------------------------------
-- mover_ubicacion: cambia el padre; rechaza ciclos (el trigger también lo controla).
---------------------------------------------------------------------------
create or replace function public.mover_ubicacion(p_id uuid, p_nuevo_padre uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_nuevo_padre is not null
     and not exists (select 1 from public.ubicaciones where id = p_nuevo_padre) then
    raise exception 'La ubicación de destino no existe' using errcode = 'no_data_found';
  end if;

  -- El trigger evitar_ciclos_ubicacion rechaza "adentro de sí misma" y "adentro de una descendiente".
  update public.ubicaciones set padre_id = p_nuevo_padre where id = p_id;
  if not found then
    raise exception 'Esa ubicación no existe' using errcode = 'no_data_found';
  end if;
end $$;

---------------------------------------------------------------------------
-- buscar: ítems y ubicaciones, sin tildes ni mayúsculas, con la ruta de cada resultado.
-- Busca por "contiene" (nombre, notas, prestado a) y tolera errores de tipeo (trigramas).
---------------------------------------------------------------------------
create or replace function public.buscar(texto text)
returns table (
  tipo         text,
  id           uuid,
  nombre       text,
  ruta         text,
  ubicacion_id uuid,
  item         jsonb,
  puntaje      real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select public.normalizar(btrim(coalesce(texto, ''))) as t
  ),
  pat as (
    select
      t,
      '%' || replace(replace(replace(t, '\', '\\'), '%', '\%'), '_', '\_') || '%' as p
    from q
  ),
  resultados as (
    select
      'ubicacion'::text as tipo,
      u.id,
      u.nombre,
      u.ruta,
      u.padre_id as ubicacion_id,
      null::jsonb as item,
      greatest(
        case when public.normalizar(u.nombre) like pat.p then 1.0 else 0 end,
        extensions.word_similarity(pat.t, public.normalizar(u.nombre))
      )::real as puntaje
    from public.ubicaciones_con_ruta u
    cross join pat
    where pat.t <> ''
      and (public.normalizar(u.nombre) like pat.p
           or pat.t operator(extensions.<%) public.normalizar(u.nombre))

    union all

    select
      'item'::text,
      i.id,
      i.nombre,
      coalesce(r.ruta, 'Sin ubicación'),
      i.ubicacion_id,
      to_jsonb(i),
      greatest(
        case when public.normalizar(i.nombre) like pat.p then 1.0
             when public.normalizar(i.notas) like pat.p
               or public.normalizar(i.prestado_a) like pat.p then 0.95
             else 0 end,
        extensions.word_similarity(pat.t, public.normalizar(i.nombre))
      )::real
    from public.items i
    cross join pat
    left join public.ubicaciones_con_ruta r on r.id = i.ubicacion_id
    where pat.t <> ''
      and (public.normalizar(i.nombre) like pat.p
           or public.normalizar(i.notas) like pat.p
           or public.normalizar(i.prestado_a) like pat.p
           or pat.t operator(extensions.<%) public.normalizar(i.nombre))
  )
  select * from resultados
  order by puntaje desc, nombre
  limit 100
$$;

---------------------------------------------------------------------------
-- Permisos: solo usuarios con sesión.
---------------------------------------------------------------------------
revoke all on public.ubicaciones_con_ruta from anon;
revoke execute on function public.borrar_ubicacion(uuid) from public, anon;
revoke execute on function public.restaurar_ubicacion(jsonb) from public, anon;
revoke execute on function public.mover_ubicacion(uuid, uuid) from public, anon;
revoke execute on function public.buscar(text) from public, anon;
grant execute on function public.borrar_ubicacion(uuid) to authenticated;
grant execute on function public.restaurar_ubicacion(jsonb) to authenticated;
grant execute on function public.mover_ubicacion(uuid, uuid) to authenticated;
grant execute on function public.buscar(text) to authenticated;
