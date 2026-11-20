-- Código de referencia de todo lo que llega por la página web: JP1001, JP1002…
-- Un solo contador para leads y renovaciones, así el código nunca se repite y
-- el asesor sabe de un vistazo que el contacto vino de la web.

create sequence if not exists public.referencia_web_seq start 1001;

create or replace function public.nueva_referencia_web() returns text
language sql volatile as $$
  select 'JP' || nextval('public.referencia_web_seq')::text
$$;

alter table public.leads add column if not exists referencia text;
alter table public.renovaciones add column if not exists referencia text;

-- Los registros que ya existen reciben código en el orden en que llegaron.
with todos as (
  select 'leads' as tabla, id::text as id, created_at from public.leads where referencia is null
  union all
  select 'renovaciones', id::text, created_at from public.renovaciones where referencia is null
),
numerados as (
  select tabla, id, row_number() over (order by created_at, id) as n from todos
),
_leads as (
  update public.leads l set referencia = 'JP' || (1000 + n.n)
  from numerados n where n.tabla = 'leads' and l.id::text = n.id
  returning 1
)
update public.renovaciones r set referencia = 'JP' || (1000 + n.n)
from numerados n where n.tabla = 'renovaciones' and r.id::text = n.id;

select setval(
  'public.referencia_web_seq',
  greatest(
    1000,
    coalesce((select max(substring(referencia from 3)::int) from public.leads), 1000),
    coalesce((select max(substring(referencia from 3)::int) from public.renovaciones), 1000)
  )
);

alter table public.leads alter column referencia set default public.nueva_referencia_web();
alter table public.renovaciones alter column referencia set default public.nueva_referencia_web();
alter table public.leads alter column referencia set not null;
alter table public.renovaciones alter column referencia set not null;

create unique index if not exists leads_referencia_key on public.leads (referencia);
create unique index if not exists renovaciones_referencia_key on public.renovaciones (referencia);
