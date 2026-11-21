-- Asignación con equilibrio: el lead nuevo va al asesor activo con menos leads
-- asignados hoy (hora de Colombia); si empatan, al azar. Así nadie acumula
-- mucho más que el otro (con azar puro salían días de 12 contra 28).
-- Sin dividir por tipo de seguro. Se mantiene la regla del mismo cliente: si
-- ese teléfono ya tiene un lead con un asesor activo, le toca a él.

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
    -- Cliente nuevo: el que menos leads lleva hoy; si empatan, al azar.
    select a.id into v_elegido
    from public.asesores a
    left join (
      select l.asignado_a, count(*) as n
      from public.leads l
      where l.asignado_at >= (date_trunc('day', now() at time zone 'America/Bogota') at time zone 'America/Bogota')
      group by l.asignado_a
    ) hoy on hoy.asignado_a = a.id
    where a.rol = 'asesor' and a.activo and a.acceso
    order by coalesce(hoy.n, 0), random()
    limit 1;
  end if;

  if v_elegido is null then return null; end if; -- nadie activo: queda sin asignar

  update public.leads set asignado_a = v_elegido, asignado_at = clock_timestamp() where id = p_lead;
  insert into public.lead_eventos (lead_id, asesor_id, tipo, detalle)
  values (p_lead, v_elegido, 'asignado',
          jsonb_build_object('regla', case when v_previo is not null then 'mismo_cliente' else 'equilibrio' end));
  return v_elegido;
end $$;

revoke all on function public.asignar_lead(uuid) from public, anon, authenticated;
grant execute on function public.asignar_lead(uuid) to service_role;
