-- Cola de avisos (patrón "outbox"). Cada aviso que sale de un lead (Telegram,
-- correo, Meta, asignación…) se guarda aquí ANTES de responder al cliente y se
-- procesa después. Si un servicio falla, el aviso no se pierde: se reintenta
-- con espera creciente (2, 4, 8, 16, 32 y 60 min). Al sexto intento fallido se
-- deja de intentar y se alerta al admin.
--
-- Privacidad: `datos` lleva lo necesario para el aviso (nombre, teléfono…). Se
-- vacía apenas el aviso sale bien, y la fila se borra con el lead.

create table if not exists public.avisos_pendientes (
  id            uuid primary key default gen_random_uuid(),
  tipo          text not null,
  lead_id       uuid references public.leads(id) on delete cascade,
  datos         jsonb not null default '{}'::jsonb,
  intentos      int not null default 0,
  proximo_at    timestamptz not null default now(),
  ultimo_error  text,
  hecho_at      timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists avisos_pendientes_cola_idx
  on public.avisos_pendientes (proximo_at)
  where hecho_at is null;

alter table public.avisos_pendientes enable row level security;
revoke all on public.avisos_pendientes from anon, authenticated;

-- Toma hasta p_limite avisos listos y los "reserva": sube el intento y corre
-- proximo_at hacia adelante. Si el proceso muere a mitad, el aviso vuelve a
-- estar listo cuando se cumpla esa espera. `skip locked` evita que dos
-- procesos tomen el mismo aviso.
create or replace function public.tomar_avisos(p_limite int, p_ids uuid[] default null)
returns setof public.avisos_pendientes
language sql as $$
  update public.avisos_pendientes a
     set intentos   = a.intentos + 1,
         proximo_at = now() + make_interval(mins => least(60, (2 ^ (a.intentos + 1))::int))
   where a.id in (
     select p.id
       from public.avisos_pendientes p
      where p.hecho_at is null
        and p.proximo_at <= now()
        and p.intentos < 6
        and (p_ids is null or p.id = any(p_ids))
      order by p.proximo_at
      limit greatest(1, least(p_limite, 100))
      for update skip locked)
  returning a.*;
$$;

revoke all on function public.tomar_avisos(int, uuid[]) from public, anon, authenticated;
grant execute on function public.tomar_avisos(int, uuid[]) to service_role;
