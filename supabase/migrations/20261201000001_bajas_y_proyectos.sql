-- Taller · bajas (totales y parciales) y proyectos que consumen materiales al finalizar.
--
-- Baja total:   el ítem sale del inventario (roto, perdido, regalado…) pero NO se borra:
--               queda con dado_de_baja_en y se puede reactivar.
-- Baja parcial: se descuenta una cantidad con motivo ("3 m de cable, consumido").
-- Proyecto:     lista de materiales con cantidades; al finalizarlo se descuentan todos juntos
--               (una baja parcial "consumido" por material, ligada al proyecto). Reabrirlo los devuelve.
-- Cada baja queda en la tabla `bajas` (historial). Anular una baja la revierte y la saca del historial.

---------------------------------------------------------------------------
-- Ítems: marca de "dado de baja".
---------------------------------------------------------------------------
alter table public.items add column dado_de_baja_en timestamptz null;

comment on column public.items.dado_de_baja_en is
  'Si tiene fecha, el ítem está dado de baja: no aparece en el inventario pero sigue guardado.';

-- (id, owner_id) único para las FK compuestas de bajas y proyecto_materiales (igual que ubicaciones).
alter table public.items add constraint items_id_owner_key unique (id, owner_id);

-- "Para reponer" no tiene que contar lo dado de baja: se rehace la columna calculada.
drop index public.items_para_reponer_idx;
alter table public.items drop column para_reponer;
alter table public.items add column para_reponer boolean generated always as (
  tipo = 'material' and stock_minimo is not null and cantidad <= stock_minimo and dado_de_baja_en is null
) stored;
create index items_para_reponer_idx on public.items (owner_id) where para_reponer;
create index items_dados_de_baja_idx on public.items (owner_id) where dado_de_baja_en is not null;

---------------------------------------------------------------------------
-- Proyectos
---------------------------------------------------------------------------
create table public.proyectos (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre         text not null check (length(btrim(nombre)) > 0),
  notas          text null,
  estado         text not null default 'abierto' check (estado in ('abierto', 'finalizado')),
  finalizado_en  timestamptz null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint proyectos_id_owner_key unique (id, owner_id),
  constraint proyectos_finalizado_con_fecha check ((estado = 'finalizado') = (finalizado_en is not null))
);

comment on table public.proyectos is
  'Trabajos que usan materiales. Al finalizar, sus materiales se descuentan del inventario.';

create index proyectos_owner_idx on public.proyectos (owner_id, estado);

create trigger proyectos_actualizado_en
  before update on public.proyectos
  for each row execute function public.tocar_actualizado_en();

create table public.proyecto_materiales (
  proyecto_id uuid not null,
  item_id     uuid not null,
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cantidad    numeric not null check (cantidad > 0),
  creado_en   timestamptz not null default now(),
  primary key (proyecto_id, item_id),
  constraint proyecto_materiales_proyecto_fkey foreign key (proyecto_id, owner_id)
    references public.proyectos (id, owner_id) on delete cascade,
  constraint proyecto_materiales_item_fkey foreign key (item_id, owner_id)
    references public.items (id, owner_id) on delete cascade
);

comment on table public.proyecto_materiales is
  'Cuánto de cada material va a usar un proyecto (se descuenta al finalizarlo).';

create index proyecto_materiales_item_idx on public.proyecto_materiales (item_id);

---------------------------------------------------------------------------
-- Bajas (historial)
---------------------------------------------------------------------------
create table public.bajas (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Si el ítem se elimina después, la baja queda en el historial con su nombre y unidad.
  item_id     uuid null,
  item_nombre text not null,
  unidad      text null,
  tipo        text not null check (tipo in ('parcial', 'total')),
  -- parcial: lo que se descontó · total: la cantidad que tenía al darlo de baja.
  cantidad    numeric not null check (cantidad >= 0),
  motivo      text not null check (motivo in ('consumido', 'roto', 'perdido', 'vencido', 'regalado', 'otro')),
  nota        text null,
  proyecto_id uuid null,
  creado_en   timestamptz not null default now(),
  constraint bajas_item_fkey foreign key (item_id, owner_id)
    references public.items (id, owner_id) on delete set null (item_id),
  constraint bajas_proyecto_fkey foreign key (proyecto_id, owner_id)
    references public.proyectos (id, owner_id) on delete set null (proyecto_id)
);

comment on table public.bajas is
  'Historial de bajas: totales (el ítem sale del inventario) y parciales (se descuenta una cantidad).';

create index bajas_owner_fecha_idx on public.bajas (owner_id, creado_en desc);
create index bajas_item_idx on public.bajas (item_id);
create index bajas_proyecto_idx on public.bajas (proyecto_id);

---------------------------------------------------------------------------
-- RLS: cada usuario ve y toca solo lo suyo.
---------------------------------------------------------------------------
alter table public.proyectos enable row level security;
alter table public.proyecto_materiales enable row level security;
alter table public.bajas enable row level security;

create policy "proyectos: ver los propios" on public.proyectos
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "proyectos: crear propios" on public.proyectos
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "proyectos: editar los propios" on public.proyectos
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "proyectos: borrar los propios" on public.proyectos
  for delete to authenticated using (owner_id = (select auth.uid()));

create policy "proyecto_materiales: ver los propios" on public.proyecto_materiales
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "proyecto_materiales: crear propios" on public.proyecto_materiales
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "proyecto_materiales: editar los propios" on public.proyecto_materiales
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "proyecto_materiales: borrar los propios" on public.proyecto_materiales
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Las bajas no se editan: se crean y se anulan (con las rpc de abajo).
create policy "bajas: ver las propias" on public.bajas
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "bajas: crear propias" on public.bajas
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "bajas: borrar las propias" on public.bajas
  for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.proyectos, public.proyecto_materiales, public.bajas from anon;

---------------------------------------------------------------------------
-- Vista de ubicaciones: los conteos no cuentan lo dado de baja.
---------------------------------------------------------------------------
create or replace view public.ubicaciones_con_ruta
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
  (select count(*) from public.items i
    where i.ubicacion_id = a.id and i.dado_de_baja_en is null)::int as items_directos,
  (select count(*)
     from public.items i
     join arbol d on d.id = i.ubicacion_id
    where a.id = any (d.ruta_ids) and i.dado_de_baja_en is null)::int as items_total
from arbol a;

---------------------------------------------------------------------------
-- buscar: igual que antes, sin los ítems dados de baja.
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
      and i.dado_de_baja_en is null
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
-- dar_de_baja: total (p_cantidad null) o parcial (descuenta p_cantidad). Devuelve el id de la baja.
---------------------------------------------------------------------------
create or replace function public.dar_de_baja(
  p_item     uuid,
  p_motivo   text,
  p_cantidad numeric default null,
  p_nota     text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_it   public.items;
  v_cant numeric;
  v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
  v_id   uuid;
begin
  if p_motivo is null
     or p_motivo not in ('consumido', 'roto', 'perdido', 'vencido', 'regalado', 'otro') then
    raise exception 'Elegí un motivo' using errcode = 'check_violation';
  end if;

  select * into v_it from public.items where id = p_item for update;
  if not found then
    raise exception 'Ese ítem no existe' using errcode = 'no_data_found';
  end if;
  if v_it.dado_de_baja_en is not null then
    raise exception 'Ese ítem ya está dado de baja' using errcode = 'check_violation';
  end if;

  if p_cantidad is null then
    update public.items set dado_de_baja_en = now() where id = p_item;
    insert into public.bajas (item_id, item_nombre, unidad, tipo, cantidad, motivo, nota)
    values (p_item, v_it.nombre, v_it.unidad, 'total', v_it.cantidad, p_motivo, v_nota)
    returning id into v_id;
    return v_id;
  end if;

  v_cant := round(p_cantidad, 2);
  if v_cant <= 0 then
    raise exception 'La cantidad tiene que ser mayor que 0' using errcode = 'check_violation';
  end if;
  if v_cant > v_it.cantidad then
    raise exception 'Solo hay % %', replace(trim_scale(v_it.cantidad)::text, '.', ','), coalesce(v_it.unidad, '')
      using errcode = 'check_violation';
  end if;

  update public.items set cantidad = round(cantidad - v_cant, 2) where id = p_item;
  insert into public.bajas (item_id, item_nombre, unidad, tipo, cantidad, motivo, nota)
  values (p_item, v_it.nombre, v_it.unidad, 'parcial', v_cant, p_motivo, v_nota)
  returning id into v_id;
  return v_id;
end $$;

---------------------------------------------------------------------------
-- anular_baja: la revierte (devuelve la cantidad o reactiva el ítem) y la saca del historial.
---------------------------------------------------------------------------
create or replace function public.anular_baja(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_b public.bajas;
begin
  -- delete … returning la lee y la bloquea a la vez (un select … for update pediría permiso de
  -- update por RLS, y las bajas no se editan). Si algo falla abajo, la transacción la devuelve.
  delete from public.bajas where id = p_id returning * into v_b;
  if not found then
    raise exception 'Esa baja ya no existe' using errcode = 'no_data_found';
  end if;
  if v_b.item_id is null then
    raise exception 'El ítem de esa baja se eliminó: no hay a dónde devolverlo' using errcode = 'check_violation';
  end if;

  if v_b.tipo = 'total' then
    update public.items set dado_de_baja_en = null where id = v_b.item_id;
  else
    update public.items set cantidad = round(cantidad + v_b.cantidad, 2) where id = v_b.item_id;
  end if;
end $$;

---------------------------------------------------------------------------
-- fijar_material: asigna (o suma, o quita con cantidad 0) un material a un proyecto abierto.
-- Devuelve la cantidad asignada que quedó (0 si se quitó).
---------------------------------------------------------------------------
create or replace function public.fijar_material(
  p_proyecto uuid,
  p_item     uuid,
  p_cantidad numeric,
  p_sumar    boolean default false
)
returns numeric
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_estado text;
  v_it     public.items;
  v_cant   numeric := round(coalesce(p_cantidad, 0), 2);
  v_final  numeric;
begin
  select estado into v_estado from public.proyectos where id = p_proyecto for update;
  if not found then
    raise exception 'Ese proyecto no existe' using errcode = 'no_data_found';
  end if;
  if v_estado <> 'abierto' then
    raise exception 'El proyecto está finalizado: reabrilo para cambiar los materiales'
      using errcode = 'check_violation';
  end if;
  if v_cant < 0 then
    raise exception 'La cantidad no puede ser negativa' using errcode = 'check_violation';
  end if;

  if v_cant = 0 then
    if p_sumar then
      raise exception 'La cantidad tiene que ser mayor que 0' using errcode = 'check_violation';
    end if;
    delete from public.proyecto_materiales where proyecto_id = p_proyecto and item_id = p_item;
    return 0;
  end if;

  select * into v_it from public.items where id = p_item;
  if not found then
    raise exception 'Ese material no existe' using errcode = 'no_data_found';
  end if;
  if v_it.tipo <> 'material' then
    raise exception 'Solo se pueden asignar materiales' using errcode = 'check_violation';
  end if;
  if v_it.dado_de_baja_en is not null then
    raise exception 'Ese material está dado de baja' using errcode = 'check_violation';
  end if;

  insert into public.proyecto_materiales as pm (proyecto_id, item_id, cantidad)
  values (p_proyecto, p_item, v_cant)
  on conflict (proyecto_id, item_id) do update
    set cantidad = case when p_sumar then round(pm.cantidad + excluded.cantidad, 2) else excluded.cantidad end
  returning pm.cantidad into v_final;
  return v_final;
end $$;

---------------------------------------------------------------------------
-- finalizar_proyecto: descuenta cada material (lo que haya, sin bajar de 0) y deja el proyecto
-- finalizado. Devuelve { bajas, faltantes: [{nombre, unidad, faltan}], omitidos: [nombre] }.
---------------------------------------------------------------------------
create or replace function public.finalizar_proyecto(p_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_p         public.proyectos;
  r           record;
  v_desc      numeric;
  v_bajas     int := 0;
  v_faltantes jsonb := '[]'::jsonb;
  v_omitidos  jsonb := '[]'::jsonb;
begin
  select * into v_p from public.proyectos where id = p_id for update;
  if not found then
    raise exception 'Ese proyecto no existe' using errcode = 'no_data_found';
  end if;
  if v_p.estado <> 'abierto' then
    raise exception 'Ese proyecto ya está finalizado' using errcode = 'check_violation';
  end if;

  for r in
    select pm.cantidad as asignado, i.id, i.nombre, i.unidad, i.cantidad as hay, i.dado_de_baja_en
      from public.proyecto_materiales pm
      join public.items i on i.id = pm.item_id
     where pm.proyecto_id = p_id
     order by i.nombre
       for update of i
  loop
    if r.dado_de_baja_en is not null then
      v_omitidos := v_omitidos || to_jsonb(r.nombre);
      continue;
    end if;

    v_desc := least(r.asignado, r.hay);
    if r.asignado > r.hay then
      v_faltantes := v_faltantes
        || jsonb_build_object('nombre', r.nombre, 'unidad', r.unidad, 'faltan', r.asignado - r.hay);
    end if;

    if v_desc > 0 then
      update public.items set cantidad = round(cantidad - v_desc, 2) where id = r.id;
      insert into public.bajas (item_id, item_nombre, unidad, tipo, cantidad, motivo, proyecto_id)
      values (r.id, r.nombre, r.unidad, 'parcial', v_desc, 'consumido', p_id);
      v_bajas := v_bajas + 1;
    end if;
  end loop;

  update public.proyectos set estado = 'finalizado', finalizado_en = now() where id = p_id;

  return jsonb_build_object('bajas', v_bajas, 'faltantes', v_faltantes, 'omitidos', v_omitidos);
end $$;

---------------------------------------------------------------------------
-- reabrir_proyecto: devuelve al inventario lo que se descontó al finalizar y lo deja abierto.
---------------------------------------------------------------------------
create or replace function public.reabrir_proyecto(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_p public.proyectos;
begin
  select * into v_p from public.proyectos where id = p_id for update;
  if not found then
    raise exception 'Ese proyecto no existe' using errcode = 'no_data_found';
  end if;
  if v_p.estado <> 'finalizado' then
    raise exception 'Ese proyecto ya está abierto' using errcode = 'check_violation';
  end if;

  update public.items i
     set cantidad = round(i.cantidad + b.total, 2)
    from (select item_id, sum(cantidad) as total
            from public.bajas
           where proyecto_id = p_id and item_id is not null and tipo = 'parcial'
           group by item_id) b
   where i.id = b.item_id;

  delete from public.bajas where proyecto_id = p_id and tipo = 'parcial';
  update public.proyectos set estado = 'abierto', finalizado_en = null where id = p_id;
end $$;

---------------------------------------------------------------------------
-- importar: ahora también reemplaza proyectos, sus materiales y el historial de bajas.
-- Las copias viejas (sin esas listas) se importan igual: quedan vacías.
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
                            prestado_a, notas, foto_path, creado_en, dado_de_baja_en)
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
         (i ->> 'dado_de_baja_en')::timestamptz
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

---------------------------------------------------------------------------
-- Permisos: solo usuarios con sesión.
---------------------------------------------------------------------------
revoke execute on function public.dar_de_baja(uuid, text, numeric, text) from public, anon;
revoke execute on function public.anular_baja(uuid) from public, anon;
revoke execute on function public.fijar_material(uuid, uuid, numeric, boolean) from public, anon;
revoke execute on function public.finalizar_proyecto(uuid) from public, anon;
revoke execute on function public.reabrir_proyecto(uuid) from public, anon;
grant execute on function public.dar_de_baja(uuid, text, numeric, text) to authenticated;
grant execute on function public.anular_baja(uuid) to authenticated;
grant execute on function public.fijar_material(uuid, uuid, numeric, boolean) to authenticated;
grant execute on function public.finalizar_proyecto(uuid) to authenticated;
grant execute on function public.reabrir_proyecto(uuid) to authenticated;
