-- Panel de leads: cartera (lo que pasa después de vender).
--
-- La asignación de leads NO se toca aquí: la vigente es la de
-- 20261120000400_asignacion_aleatoria.sql (al azar entre los activos).
--
--  1. Vencimiento de la póliza vendida: al ganar un lead se guarda cuándo
--     vence y se agenda la renovación en public.renovaciones.
--  2. Comisiones: % por aseguradora (y opcionalmente por ramo) para mostrar lo
--     que gana Vantrust, no solo la prima. Lo llena el admin con sus contratos.
--  3. Venta cruzada: a los 30 días de una venta se crea un lead para ofrecerle
--     otro seguro al mismo cliente (lo hace el cron diario).
--
-- Cómo aplicarla: Supabase > SQL Editor > pega este archivo > Run.
-- Requiere las migraciones anteriores del panel.

-- ── 1. Vencimiento y renovación de lo vendido ─────────────────────────────
alter table public.leads
  add column if not exists poliza_vence date,
  add column if not exists cruzada_at timestamptz,     -- cuándo se creó su lead de venta cruzada
  add column if not exists origen_lead_id uuid references public.leads (id) on delete set null;

-- Una renovación puede venir del formulario /renovacion (cliente de otra
-- agencia) o de una venta propia ganada en el panel.
alter table public.renovaciones
  add column if not exists origen text not null default 'formulario'
    check (origen in ('formulario', 'venta')),
  add column if not exists lead_id uuid references public.leads (id) on delete set null,
  add column if not exists asesor_id uuid references public.asesores (id) on delete set null,
  add column if not exists lead_renovacion_id uuid references public.leads (id) on delete set null;

-- Una venta agenda una sola renovación (si se corrige la fecha, se actualiza).
-- Índice completo, no parcial: upsert (on conflict) no sabe usar uno parcial.
-- Las del formulario tienen lead_id null y no chocan entre sí.
drop index if exists public.renovaciones_lead_idx;
create unique index if not exists renovaciones_lead_uidx
  on public.renovaciones (lead_id);

create index if not exists leads_cruzada_idx
  on public.leads (cerrado_at) where etapa = 'ganado' and cruzada_at is null;

-- ── 2. Comisiones ──────────────────────────────────────────────────────────
-- ramo null = aplica a todos los ramos de esa aseguradora. Si hay una fila
-- específica del ramo, gana sobre la general.
create table if not exists public.comisiones (
  id          uuid primary key default gen_random_uuid(),
  updated_at  timestamptz not null default now(),
  aseguradora text not null,
  ramo        text,
  porcentaje  numeric(5, 2) not null check (porcentaje >= 0 and porcentaje <= 100)
);

create unique index if not exists comisiones_unica_idx
  on public.comisiones (aseguradora, coalesce(ramo, ''));

drop trigger if exists comisiones_set_updated_at on public.comisiones;
create trigger comisiones_set_updated_at
  before update on public.comisiones
  for each row execute function public.set_updated_at();

-- Solo el servidor (service role) lee y escribe.
alter table public.comisiones enable row level security;
-- Sin acceso para anon/authenticated, como las demás tablas del panel
-- (defensa extra por si alguien agrega una política por error).
revoke all on table public.comisiones from anon, authenticated;
