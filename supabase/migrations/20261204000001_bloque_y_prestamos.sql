-- Taller · cambios en bloque (varios ítems o ubicaciones a la vez) y fecha de los préstamos.

---------------------------------------------------------------------------
-- Fecha del préstamo
---------------------------------------------------------------------------
alter table public.items add column prestado_desde date null;

comment on column public.items.prestado_desde is
  'Desde cuándo está prestado (fecha de Uruguay). Se borra al devolverlo. Los préstamos anteriores a esta columna quedan sin fecha.';

-- Sin persona no hay fecha. Si se presta (o cambia de persona) sin indicar fecha, se pone la de hoy.
create or replace function public.fecha_prestamo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.prestado_a is null then
    new.prestado_desde := null;
  elsif new.prestado_desde is null
        and (tg_op = 'INSERT' or old.prestado_a is distinct from new.prestado_a) then
    new.prestado_desde := (now() at time zone 'America/Montevideo')::date;
  end if;
  return new;
end $$;

create trigger items_fecha_prestamo
  before insert or update on public.items
  for each row execute function public.fecha_prestamo();

---------------------------------------------------------------------------
-- actualizar_items: cambia varios ítems de una vez (todo o nada).
-- p_filas = [{ id, ubicacion_id?, prestado_a?, prestado_desde?, tipo?, categoria?, estado?, stock_minimo? }]
-- Solo se tocan las claves que vienen en cada fila. Devuelve cómo estaban (para deshacer con la misma función).
-- Si la ubicación de destino ya no existe, el ítem queda sin ubicación.
---------------------------------------------------------------------------
create or replace function public.actualizar_items(p_filas jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_antes jsonb;
begin
  if jsonb_typeof(p_filas) is distinct from 'array' then
    raise exception 'Datos inválidos' using errcode = 'invalid_parameter_value';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', i.id,
           'ubicacion_id', i.ubicacion_id,
           'prestado_a', i.prestado_a,
           'prestado_desde', i.prestado_desde,
           'tipo', i.tipo,
           'categoria', i.categoria,
           'estado', i.estado,
           'stock_minimo', i.stock_minimo)), '[]'::jsonb)
    into v_antes
    from public.items i
   where i.id in (select (x ->> 'id')::uuid from jsonb_array_elements(p_filas) x);

  update public.items i
     set ubicacion_id   = case when f.fila ? 'ubicacion_id'
                               then (select u.id from public.ubicaciones u
                                      where u.id = (f.fila ->> 'ubicacion_id')::uuid)
                               else i.ubicacion_id end,
         prestado_a     = case when f.fila ? 'prestado_a'
                               then nullif(btrim(f.fila ->> 'prestado_a'), '') else i.prestado_a end,
         prestado_desde = case when f.fila ? 'prestado_desde'
                               then (f.fila ->> 'prestado_desde')::date
                               when f.fila ? 'prestado_a' then null -- lo completa el trigger
                               else i.prestado_desde end,
         tipo           = case when f.fila ? 'tipo' then f.fila ->> 'tipo' else i.tipo end,
         categoria      = case when f.fila ? 'categoria' then f.fila ->> 'categoria' else i.categoria end,
         estado         = case when f.fila ? 'estado' then f.fila ->> 'estado' else i.estado end,
         stock_minimo   = case when f.fila ? 'stock_minimo'
                               then (f.fila ->> 'stock_minimo')::numeric else i.stock_minimo end
    from (select (x ->> 'id')::uuid as id, x as fila from jsonb_array_elements(p_filas) x) f
   where i.id = f.id;

  return v_antes;
end $$;

---------------------------------------------------------------------------
-- mover_ubicaciones: cambia el padre de varias ubicaciones (todo o nada).
-- p_filas = [{ id, padre_id }]. Devuelve los padres anteriores (para deshacer con la misma función).
-- El trigger evitar_ciclos_ubicacion rechaza meter una adentro de sí misma o de una descendiente.
-- Si el padre ya no existe, queda como espacio principal.
---------------------------------------------------------------------------
create or replace function public.mover_ubicaciones(p_filas jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_antes jsonb;
  v_fila  jsonb;
begin
  if jsonb_typeof(p_filas) is distinct from 'array' then
    raise exception 'Datos inválidos' using errcode = 'invalid_parameter_value';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'padre_id', u.padre_id)), '[]'::jsonb)
    into v_antes
    from public.ubicaciones u
   where u.id in (select (x ->> 'id')::uuid from jsonb_array_elements(p_filas) x);

  for v_fila in select x from jsonb_array_elements(p_filas) x loop
    update public.ubicaciones
       set padre_id = (select p.id from public.ubicaciones p where p.id = (v_fila ->> 'padre_id')::uuid)
     where id = (v_fila ->> 'id')::uuid;
  end loop;

  return v_antes;
end $$;

revoke execute on function public.actualizar_items(jsonb) from public, anon;
revoke execute on function public.mover_ubicaciones(jsonb) from public, anon;
grant execute on function public.actualizar_items(jsonb) to authenticated, service_role;
grant execute on function public.mover_ubicaciones(jsonb) to authenticated, service_role;

---------------------------------------------------------------------------
-- importar: igual que antes, pero también restaura la fecha del préstamo.
---------------------------------------------------------------------------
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
                               from public.items i where i.owner_id = v_uid), '[]'::jsonb),
    'proyectos',   coalesce((select jsonb_agg(to_jsonb(p) - 'owner_id' - 'actualizado_en')
                               from public.proyectos p where p.owner_id = v_uid), '[]'::jsonb),
    'proyecto_materiales', coalesce((select jsonb_agg(to_jsonb(m) - 'owner_id')
                               from public.proyecto_materiales m where m.owner_id = v_uid), '[]'::jsonb),
    'bajas',       coalesce((select jsonb_agg(to_jsonb(b) - 'owner_id')
                               from public.bajas b where b.owner_id = v_uid), '[]'::jsonb)
  ) into v_prev;

  -- Borrar todo lo propio (con WHERE explícito).
  delete from public.bajas where owner_id = v_uid;
  delete from public.proyecto_materiales where owner_id = v_uid;
  delete from public.proyectos where owner_id = v_uid;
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
                            prestado_a, notas, foto_path, creado_en, dado_de_baja_en,
                            categoria, estado, prestado_desde)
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
         coalesce((i ->> 'creado_en')::timestamptz, now()),
         (i ->> 'dado_de_baja_en')::timestamptz,
         case when i ->> 'categoria' in ('nuevo', 'usado') then i ->> 'categoria' end,
         case when i ->> 'estado' in ('bien', 'medio', 'mal') then i ->> 'estado' end,
         (i ->> 'prestado_desde')::date
    from jsonb_array_elements(coalesce(p_datos -> 'items', '[]'::jsonb)) i;

  insert into public.proyectos (id, owner_id, nombre, notas, estado, finalizado_en, creado_en)
  select (p ->> 'id')::uuid,
         v_uid,
         btrim(p ->> 'nombre'),
         nullif(btrim(p ->> 'notas'), ''),
         case when p ->> 'estado' = 'finalizado' then 'finalizado' else 'abierto' end,
         case when p ->> 'estado' = 'finalizado'
              then coalesce((p ->> 'finalizado_en')::timestamptz, now()) end,
         coalesce((p ->> 'creado_en')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_datos -> 'proyectos', '[]'::jsonb)) p;

  insert into public.proyecto_materiales (proyecto_id, item_id, owner_id, cantidad, creado_en)
  select (m ->> 'proyecto_id')::uuid,
         (m ->> 'item_id')::uuid,
         v_uid,
         (m ->> 'cantidad')::numeric,
         coalesce((m ->> 'creado_en')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_datos -> 'proyecto_materiales', '[]'::jsonb)) m
   where (m ->> 'cantidad')::numeric > 0
     and exists (select 1 from public.proyectos x where x.id = (m ->> 'proyecto_id')::uuid and x.owner_id = v_uid)
     and exists (select 1 from public.items x where x.id = (m ->> 'item_id')::uuid and x.owner_id = v_uid)
  on conflict (proyecto_id, item_id) do nothing;

  insert into public.bajas (id, owner_id, item_id, item_nombre, unidad, tipo, cantidad, motivo, nota,
                            proyecto_id, creado_en)
  select (b ->> 'id')::uuid,
         v_uid,
         case when exists (select 1 from public.items x
                            where x.id = (b ->> 'item_id')::uuid and x.owner_id = v_uid)
              then (b ->> 'item_id')::uuid end,
         coalesce(nullif(btrim(b ->> 'item_nombre'), ''), '(sin nombre)'),
         nullif(btrim(b ->> 'unidad'), ''),
         case when b ->> 'tipo' = 'total' then 'total' else 'parcial' end,
         greatest(0, coalesce((b ->> 'cantidad')::numeric, 0)),
         case when b ->> 'motivo' in ('consumido', 'roto', 'perdido', 'vencido', 'regalado', 'otro')
              then b ->> 'motivo' else 'otro' end,
         nullif(btrim(b ->> 'nota'), ''),
         case when exists (select 1 from public.proyectos x
                            where x.id = (b ->> 'proyecto_id')::uuid and x.owner_id = v_uid)
              then (b ->> 'proyecto_id')::uuid end,
         coalesce((b ->> 'creado_en')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_datos -> 'bajas', '[]'::jsonb)) b;

  return v_prev;
end $$;
