-- Guardar el % de comisión de una aseguradora (general o de un ramo) en un solo
-- paso. Antes se borraba la fila y luego se insertaba la nueva: si el insert
-- fallaba, el % quedaba borrado. El índice único usa coalesce(ramo, ''), que
-- upsert no sabe usar; por eso se reemplaza dentro de una transacción.
-- p_porcentaje null = borrar. Devuelve el % que había antes (null si no había),
-- para la auditoría.

create or replace function public.guardar_comision(p_aseguradora text, p_ramo text, p_porcentaje numeric)
returns numeric language plpgsql as $$
declare
  v_antes numeric;
begin
  select c.porcentaje into v_antes
  from public.comisiones c
  where c.aseguradora = p_aseguradora and c.ramo is not distinct from p_ramo
  for update;

  delete from public.comisiones c
  where c.aseguradora = p_aseguradora and c.ramo is not distinct from p_ramo;

  if p_porcentaje is not null then
    insert into public.comisiones (aseguradora, ramo, porcentaje)
    values (p_aseguradora, p_ramo, p_porcentaje);
  end if;
  return v_antes;
end $$;

revoke all on function public.guardar_comision(text, text, numeric) from public, anon, authenticated;
grant execute on function public.guardar_comision(text, text, numeric) to service_role;
