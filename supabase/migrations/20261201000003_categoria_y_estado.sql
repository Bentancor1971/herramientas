-- Taller · categoría (nuevo / usado) y estado (bien / medio / mal) de cada ítem.
-- Las dos son opcionales: los ítems que ya existían quedan sin indicar (null).

alter table public.items
  add column categoria text null check (categoria in ('nuevo', 'usado')),
  add column estado    text null check (estado in ('bien', 'medio', 'mal'));

comment on column public.items.categoria is 'Nuevo o usado (opcional).';
comment on column public.items.estado is 'Cómo está: bien, medio o mal (opcional).';

---------------------------------------------------------------------------
-- importar: igual que antes, pero también restaura categoría y estado.
-- (Las copias viejas no los traen: quedan sin indicar.)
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
                            categoria, estado)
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
         case when i ->> 'estado' in ('bien', 'medio', 'mal') then i ->> 'estado' end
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
