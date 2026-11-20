-- Carga de cada asesor, contada en la base de datos (una sola consulta y sin
-- el tope de 1.000 filas de la API). La usan "Quién tiene qué" y Equipo.
-- asignado_a null = leads sin asignar.

create or replace function public.panel_carga()
returns table (asignado_a uuid, abiertos bigint, sin_contactar bigint, atrasados bigint, ganados30 bigint)
language sql stable as $$
  select
    l.asignado_a,
    count(*) filter (where l.etapa in ('nuevo', 'contactado', 'cotizado')),
    count(*) filter (where l.etapa = 'nuevo' and l.primer_contacto_at is null),
    count(*) filter (where l.etapa in ('nuevo', 'contactado', 'cotizado') and l.proximo_seguimiento <= now()),
    count(*) filter (where l.etapa = 'ganado' and l.cerrado_at >= now() - interval '30 days')
  from public.leads l
  where l.etapa in ('nuevo', 'contactado', 'cotizado')
     or (l.etapa = 'ganado' and l.cerrado_at >= now() - interval '30 days')
  group by l.asignado_a
$$;

revoke all on function public.panel_carga() from public, anon, authenticated;
grant execute on function public.panel_carga() to service_role;
