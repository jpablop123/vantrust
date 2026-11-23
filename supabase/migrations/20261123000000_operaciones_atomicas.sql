-- Operaciones atómicas del panel y registro de cambios del admin.
--
-- 1. guardar_accion_lead: el cambio del lead, su renovación (si se ganó) y el
--    evento del historial van en una sola transacción. Antes eran tres
--    escrituras sueltas y una venta podía quedar sin renovación agendada.
-- 2. reasignar_masivo: mover los leads abiertos de un asesor (a otro, o por
--    turnos entre varios) de una vez; si algo falla no queda nada a medias.
-- 3. auditoria_admin: quién cambió qué en la configuración del panel.
--
-- Las validaciones y los mensajes siguen en TypeScript (src/lib/panel/**):
-- estas funciones solo escriben.

-- ── 1. Acción sobre un lead ───────────────────────────────────────────────

-- p_cambios: columnas del lead a cambiar (solo las de la lista de abajo; las
--   que no vienen quedan igual, y un null explícito las borra).
-- p_etapa_antes: la etapa que vio la validación; si otro la cambió entre tanto
--   se aborta, para no aplicar una transición que ya no es válida.
-- p_evento: { tipo, asesor_id, nota, detalle } o null.
-- p_renovacion: columnas de renovaciones (upsert por lead_id) o null.
create or replace function public.guardar_accion_lead(
  p_lead        uuid,
  p_etapa_antes text,
  p_cambios     jsonb,
  p_evento      jsonb,
  p_renovacion  jsonb
) returns void language plpgsql as $$
declare
  v_etapa text;
  r       public.leads;
  v       public.renovaciones;
begin
  select * into r from public.leads where id = p_lead for update;
  if not found then raise exception 'guardar_accion_lead: el lead % no existe', p_lead; end if;
  v_etapa := r.etapa;
  if p_etapa_antes is not null and v_etapa is distinct from p_etapa_antes then
    raise exception 'guardar_accion_lead: el lead cambió de etapa (% → %)', p_etapa_antes, v_etapa;
  end if;

  if p_cambios is not null and p_cambios <> '{}'::jsonb then
    -- Mezcla lo que llega sobre la fila actual; solo se copian columnas permitidas.
    r := jsonb_populate_record(r, p_cambios);
    update public.leads set
      etapa               = r.etapa,
      resultado_contacto  = r.resultado_contacto,
      ultimo_contacto_at  = r.ultimo_contacto_at,
      primer_contacto_at  = r.primer_contacto_at,
      proximo_seguimiento = r.proximo_seguimiento,
      nota_seguimiento    = r.nota_seguimiento,
      prima_valor         = r.prima_valor,
      aseguradora_cierre  = r.aseguradora_cierre,
      poliza_vence        = r.poliza_vence,
      cerrado_at          = r.cerrado_at,
      motivo_perdida      = r.motivo_perdida
    where id = p_lead;
  end if;

  if p_renovacion is not null then
    v := jsonb_populate_record(null::public.renovaciones, p_renovacion);
    insert into public.renovaciones (
      lead_id, origen, asesor_id, nombre, telefono, ramo, aseguradora_actual,
      placa, fecha_vencimiento, avisado_at, autorizacion_datos, autorizacion_at
    ) values (
      p_lead, coalesce(v.origen, 'venta'), v.asesor_id, v.nombre, v.telefono, v.ramo, v.aseguradora_actual,
      v.placa, v.fecha_vencimiento, null, coalesce(v.autorizacion_datos, false), v.autorizacion_at
    )
    on conflict (lead_id) do update set
      origen             = excluded.origen,
      asesor_id          = excluded.asesor_id,
      nombre             = excluded.nombre,
      telefono           = excluded.telefono,
      ramo               = excluded.ramo,
      aseguradora_actual = excluded.aseguradora_actual,
      placa              = excluded.placa,
      fecha_vencimiento  = excluded.fecha_vencimiento,
      avisado_at         = null, -- vencimiento nuevo: hay que volver a avisar
      autorizacion_datos = excluded.autorizacion_datos,
      autorizacion_at    = excluded.autorizacion_at;
  end if;

  if p_evento is not null then
    insert into public.lead_eventos (lead_id, asesor_id, tipo, nota, detalle)
    values (
      p_lead,
      nullif(p_evento->>'asesor_id', '')::uuid,
      p_evento->>'tipo',
      nullif(p_evento->>'nota', ''),
      coalesce(p_evento->'detalle', '{}'::jsonb)
    );
  end if;
end $$;

revoke all on function public.guardar_accion_lead(uuid, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.guardar_accion_lead(uuid, text, jsonb, jsonb, jsonb) to service_role;

-- ── 2. Reasignación masiva ────────────────────────────────────────────────

-- Reparte por turnos (en el orden de p_destinos) los leads abiertos de p_de,
-- del más antiguo al más nuevo. Devuelve cuántos le tocaron a cada destino.
create or replace function public.reasignar_masivo(
  p_de       uuid,
  p_destinos uuid[],
  p_admin    uuid
) returns table (asesor_id uuid, cantidad integer) language plpgsql as $$
declare
  v_n integer := coalesce(array_length(p_destinos, 1), 0);
begin
  if v_n = 0 then raise exception 'reasignar_masivo: no hay destinos'; end if;
  if p_de = any(p_destinos) then raise exception 'reasignar_masivo: el origen está entre los destinos'; end if;
  if (select count(*) from public.asesores a where a.id = any(p_destinos)) <> v_n then
    raise exception 'reasignar_masivo: algún destino no existe o está repetido';
  end if;

  -- Bloquea los leads a mover: nadie los toca mientras se reparten.
  perform 1 from public.leads l
  where l.asignado_a = p_de and l.etapa in ('nuevo', 'contactado', 'cotizado')
  for update;

  return query
  with lista as (
    select l.id, ((row_number() over (order by l.created_at, l.id) - 1) % v_n) + 1 as pos
    from public.leads l
    where l.asignado_a = p_de and l.etapa in ('nuevo', 'contactado', 'cotizado')
  ),
  dest as (
    select d.id, d.pos, a.nombre
    from unnest(p_destinos) with ordinality as d(id, pos)
    join public.asesores a on a.id = d.id
  ),
  movidos as (
    update public.leads l
    set asignado_a = dest.id, asignado_at = now()
    from lista join dest on dest.pos = lista.pos
    where l.id = lista.id
    returning l.id as lead_id, dest.id as destino, dest.nombre
  ),
  eventos as (
    insert into public.lead_eventos (lead_id, asesor_id, tipo, detalle)
    select m.lead_id, p_admin, 'reasignado',
           jsonb_build_object('de', p_de, 'a', m.destino, 'a_nombre', m.nombre, 'masivo', true)
    from movidos m
    returning 1
  )
  select m.destino, count(*)::integer from movidos m group by m.destino;
end $$;

revoke all on function public.reasignar_masivo(uuid, uuid[], uuid) from public, anon, authenticated;
grant execute on function public.reasignar_masivo(uuid, uuid[], uuid) to service_role;

-- ── 3. Auditoría del admin ────────────────────────────────────────────────

-- Solo se agrega (nunca se edita). Las contraseñas no se guardan: solo que se generó una.
create table if not exists public.auditoria_admin (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  admin_id     uuid references public.asesores(id) on delete set null,
  admin_email  text,                 -- por si después se borra al miembro
  accion       text not null,        -- p. ej. comision_guardar, miembro_crear
  objeto_tipo  text not null,        -- comision | miembro
  objeto_id    text,                 -- id del miembro, o "Sura/vehiculo"
  antes        jsonb,
  despues      jsonb
);

create index if not exists auditoria_admin_created_idx on public.auditoria_admin (created_at desc);
create index if not exists auditoria_admin_objeto_idx on public.auditoria_admin (objeto_tipo, objeto_id, created_at desc);

-- Solo el servidor (service role) lee y escribe.
alter table public.auditoria_admin enable row level security;
revoke all on table public.auditoria_admin from anon, authenticated;
