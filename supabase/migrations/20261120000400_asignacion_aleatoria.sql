-- Asignación al azar entre los asesores activos (pedido del 20 de noviembre de
-- 2026: sin dividir por tipo de seguro). Se mantiene la regla del mismo
-- cliente: si ese teléfono ya tiene un lead con un asesor activo, le toca a él,
-- para que ningún asesor le quite el cliente a otro.

create or replace function public.asignar_lead(p_lead uuid)
returns uuid language plpgsql as $$
declare
  v_tel       text;
  v_actual    uuid;
  v_previo    uuid;
  v_elegido   uuid;
begin
  perform pg_advisory_xact_lock(hashtext('vantrust.asignar_lead'));

  select telefono_norm, asignado_a into v_tel, v_actual
  from public.leads where id = p_lead for update;
  if not found then return null; end if;
  if v_actual is not null then return v_actual; end if;

  -- Mismo cliente, mismo asesor (si sigue activo).
  select l.asignado_a into v_previo
  from public.leads l
  join public.asesores a on a.id = l.asignado_a
  where l.telefono_norm = v_tel and l.id <> p_lead
    and a.rol = 'asesor' and a.activo and a.acceso
  order by l.created_at desc
  limit 1;

  if v_previo is not null then
    v_elegido := v_previo;
  else
    -- Cliente nuevo: al azar entre los asesores que reciben leads.
    select id into v_elegido
    from public.asesores
    where rol = 'asesor' and activo and acceso
    order by random()
    limit 1;
  end if;

  if v_elegido is null then return null; end if; -- nadie activo: queda sin asignar

  update public.leads set asignado_a = v_elegido, asignado_at = clock_timestamp() where id = p_lead;
  insert into public.lead_eventos (lead_id, asesor_id, tipo, detalle)
  values (p_lead, v_elegido, 'asignado',
          jsonb_build_object('regla', case when v_previo is not null then 'mismo_cliente' else 'azar' end));
  return v_elegido;
end $$;

revoke all on function public.asignar_lead(uuid) from public, anon, authenticated;
grant execute on function public.asignar_lead(uuid) to service_role;
