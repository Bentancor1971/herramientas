-- Taller · importar una copia (reemplaza TODO lo del usuario) en una sola transacción.
-- Devuelve lo que había antes, para poder deshacer llamando de nuevo a importar() con eso.
--
-- Formato de p_datos:
--   { "ubicaciones": [{ id, nombre, padre_id, foto_path?, creado_en? }],
--     "items":       [{ id, nombre, tipo, cantidad, unidad, stock_minimo, ubicacion_id,
--                       prestado_a, notas, foto_path?, creado_en? }] }
-- Las filas quedan a nombre de quien importa (owner_id = auth.uid()). foto_path solo se acepta si
-- apunta a la carpeta propia ({uid}/...); si no, queda null y la foto se sube aparte.

create or replace function public.importar(p_datos jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_prev jsonb;
  v_pref text;
begin
  if v_uid is null then
    raise exception 'Tenés que iniciar sesión' using errcode = 'insufficient_privilege';
  end if;
  v_pref := v_uid::text || '/';

  -- Lo que había (para deshacer).
  select jsonb_build_object(
    'ubicaciones', coalesce((select jsonb_agg(to_jsonb(u) - 'owner_id' - 'actualizado_en')
                               from public.ubicaciones u where u.owner_id = v_uid), '[]'::jsonb),
    'items',       coalesce((select jsonb_agg(to_jsonb(i) - 'owner_id' - 'actualizado_en' - 'para_reponer')
                               from public.items i where i.owner_id = v_uid), '[]'::jsonb)
  ) into v_prev;

  -- Borrar todo lo propio (con WHERE explícito).
  delete from public.items where owner_id = v_uid;
  delete from public.ubicaciones where owner_id = v_uid;

  -- Ubicaciones: primero todas sin padre, después se cuelgan (así el orden del archivo no importa).
  insert into public.ubicaciones (id, owner_id, nombre, padre_id, foto_path, creado_en)
  select (u ->> 'id')::uuid,
         v_uid,
         btrim(u ->> 'nombre'),
         null,
         case when u ->> 'foto_path' like v_pref || '%' then u ->> 'foto_path' end,
         coalesce((u ->> 'creado_en')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_datos -> 'ubicaciones', '[]'::jsonb)) u;

  -- Colgar cada una de su padre (si el padre vino en el archivo). El trigger rechaza ciclos.
  update public.ubicaciones t
     set padre_id = (u ->> 'padre_id')::uuid
    from jsonb_array_elements(coalesce(p_datos -> 'ubicaciones', '[]'::jsonb)) u
   where t.id = (u ->> 'id')::uuid
     and t.owner_id = v_uid
     and u ->> 'padre_id' is not null
     and exists (select 1 from public.ubicaciones p where p.id = (u ->> 'padre_id')::uuid and p.owner_id = v_uid);

  insert into public.items (id, owner_id, nombre, tipo, cantidad, unidad, stock_minimo, ubicacion_id,
                            prestado_a, notas, foto_path, creado_en)
  select (i ->> 'id')::uuid,
         v_uid,
         btrim(i ->> 'nombre'),
         case when i ->> 'tipo' = 'material' then 'material' else 'herramienta' end,
         greatest(0, coalesce((i ->> 'cantidad')::numeric, 0)),
         nullif(btrim(i ->> 'unidad'), ''),
         (i ->> 'stock_minimo')::numeric,
         case when exists (select 1 from public.ubicaciones x
                            where x.id = (i ->> 'ubicacion_id')::uuid and x.owner_id = v_uid)
              then (i ->> 'ubicacion_id')::uuid end,
         nullif(btrim(i ->> 'prestado_a'), ''),
         nullif(btrim(i ->> 'notas'), ''),
         case when i ->> 'foto_path' like v_pref || '%' then i ->> 'foto_path' end,
         coalesce((i ->> 'creado_en')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_datos -> 'items', '[]'::jsonb)) i;

  return v_prev;
end $$;

revoke execute on function public.importar(jsonb) from public, anon;
grant execute on function public.importar(jsonb) to authenticated;
