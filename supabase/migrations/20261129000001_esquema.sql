-- Taller · esquema base: extensiones, tablas, triggers, índices y RLS.

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- unaccent() no es inmutable (depende del search_path), así que no se puede usar en índices.
-- Este envoltorio fija el diccionario y sí lo es.
create or replace function public.f_unaccent(texto text)
returns text
language sql
immutable parallel safe strict
set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, texto) $$;

-- Texto normalizado para buscar: sin tildes y en minúsculas.
create or replace function public.normalizar(texto text)
returns text
language sql
immutable parallel safe strict
set search_path = ''
as $$ select lower(public.f_unaccent(texto)) $$;

-- Mantiene actualizado_en al día en cada update.
create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end $$;

---------------------------------------------------------------------------
-- Ubicaciones
---------------------------------------------------------------------------
create table public.ubicaciones (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre         text not null check (length(btrim(nombre)) > 0),
  padre_id       uuid null,
  foto_path      text null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint ubicaciones_no_es_su_propio_padre check (padre_id is distinct from id),
  -- (id, owner_id) único para que las FK compuestas impidan colgar algo de una ubicación ajena.
  constraint ubicaciones_id_owner_key unique (id, owner_id),
  constraint ubicaciones_padre_fkey foreign key (padre_id, owner_id)
    references public.ubicaciones (id, owner_id) on delete set null (padre_id)
);

comment on table public.ubicaciones is 'Lugares del taller, anidados (Taller › Estantería › Estante › Caja).';

create index ubicaciones_owner_idx on public.ubicaciones (owner_id);
create index ubicaciones_padre_idx on public.ubicaciones (padre_id);
create index ubicaciones_nombre_trgm on public.ubicaciones
  using gin (public.normalizar(nombre) extensions.gin_trgm_ops);

create trigger ubicaciones_actualizado_en
  before update on public.ubicaciones
  for each row execute function public.tocar_actualizado_en();

-- Evita ciclos: una ubicación no puede quedar adentro de sí misma ni de una descendiente.
create or replace function public.evitar_ciclos_ubicacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.padre_id is null then
    return new;
  end if;
  if new.padre_id = new.id then
    raise exception 'Una ubicación no puede ir adentro de sí misma'
      using errcode = 'check_violation';
  end if;
  if exists (
    with recursive descendientes as (
      select u.id from public.ubicaciones u where u.padre_id = new.id
      union
      select u.id from public.ubicaciones u join descendientes d on u.padre_id = d.id
    )
    select 1 from descendientes where id = new.padre_id
  ) then
    raise exception 'No se puede mover una ubicación adentro de otra que ya está adentro de ella'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger ubicaciones_evitar_ciclos
  before insert or update of padre_id on public.ubicaciones
  for each row execute function public.evitar_ciclos_ubicacion();

---------------------------------------------------------------------------
-- Ítems (herramientas y materiales)
---------------------------------------------------------------------------
create table public.items (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre         text not null check (length(btrim(nombre)) > 0),
  tipo           text not null default 'herramienta' check (tipo in ('herramienta', 'material')),
  cantidad       numeric not null default 1 check (cantidad >= 0),
  unidad         text null,
  stock_minimo   numeric null check (stock_minimo >= 0),
  ubicacion_id   uuid null,
  prestado_a     text null,
  notas          text null,
  foto_path      text null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  -- Materiales con mínimo cargado que llegaron a ese número (lista "Para reponer").
  para_reponer   boolean generated always as (
    tipo = 'material' and stock_minimo is not null and cantidad <= stock_minimo
  ) stored,
  constraint items_ubicacion_fkey foreign key (ubicacion_id, owner_id)
    references public.ubicaciones (id, owner_id) on delete set null (ubicacion_id)
);

comment on table public.items is 'Herramientas y materiales, cada uno en una ubicación (o sin ubicación).';

create index items_owner_idx on public.items (owner_id);
create index items_ubicacion_idx on public.items (ubicacion_id);
create index items_para_reponer_idx on public.items (owner_id) where para_reponer;
create index items_prestados_idx on public.items (owner_id) where prestado_a is not null;
create index items_nombre_trgm on public.items
  using gin (public.normalizar(nombre) extensions.gin_trgm_ops);
create index items_notas_trgm on public.items
  using gin (public.normalizar(notas) extensions.gin_trgm_ops);

create trigger items_actualizado_en
  before update on public.items
  for each row execute function public.tocar_actualizado_en();

---------------------------------------------------------------------------
-- RLS: cada usuario ve y toca solo lo suyo.
---------------------------------------------------------------------------
alter table public.ubicaciones enable row level security;
alter table public.items enable row level security;

create policy "ubicaciones: ver las propias" on public.ubicaciones
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "ubicaciones: crear propias" on public.ubicaciones
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "ubicaciones: editar las propias" on public.ubicaciones
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "ubicaciones: borrar las propias" on public.ubicaciones
  for delete to authenticated using (owner_id = (select auth.uid()));

create policy "items: ver los propios" on public.items
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "items: crear propios" on public.items
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "items: editar los propios" on public.items
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "items: borrar los propios" on public.items
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Sin sesión no hay nada que ver.
revoke all on public.ubicaciones, public.items from anon;
