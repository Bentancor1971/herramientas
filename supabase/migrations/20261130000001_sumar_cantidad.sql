-- Taller · ajuste rápido de cantidad (botones − / +).
-- Suma en la base (atómico): si tocás + tres veces seguidas no se pisan entre sí.
-- Nunca baja de 0. Devuelve la cantidad nueva.

create or replace function public.sumar_cantidad(p_id uuid, p_delta numeric)
returns numeric
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cantidad numeric;
begin
  update public.items
     set cantidad = greatest(0, round(cantidad + p_delta, 2))
   where id = p_id
  returning cantidad into v_cantidad;

  if not found then
    raise exception 'Ese ítem no existe' using errcode = 'no_data_found';
  end if;
  return v_cantidad;
end $$;

revoke execute on function public.sumar_cantidad(uuid, numeric) from public, anon;
grant execute on function public.sumar_cantidad(uuid, numeric) to authenticated;
