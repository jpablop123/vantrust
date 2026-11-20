-- Archivo de WhatsApp: copia propia de todo mensaje que entra o sale por el
-- número de la empresa (WATI). Si algo se borra en WATI, aquí queda.
-- Lo llena la sincronización (cron cada minuto y webhook de WATI).

create table if not exists public.whatsapp_mensajes (
  id               text primary key,            -- id del mensaje en WATI
  conversation_id  text not null,
  telefono_norm    text,                        -- últimos 10 dígitos (cruce con leads)
  lead_id          uuid references public.leads (id) on delete set null,
  enviado          boolean not null,            -- true = lo envió la empresa
  texto            text,
  tipo             text,
  operador         text,                        -- quién lo envió desde WATI/panel
  estado           text,                        -- sent / delivered / read / failed
  fecha            timestamptz not null,
  guardado_at      timestamptz not null default now()
);

create index if not exists whatsapp_mensajes_conv_idx on public.whatsapp_mensajes (conversation_id, fecha desc);
create index if not exists whatsapp_mensajes_tel_idx on public.whatsapp_mensajes (telefono_norm, fecha desc);
create index if not exists whatsapp_mensajes_lead_idx on public.whatsapp_mensajes (lead_id, fecha desc);

alter table public.whatsapp_mensajes enable row level security;
revoke all on table public.whatsapp_mensajes from public, anon, authenticated;
grant all on table public.whatsapp_mensajes to service_role;

-- Resumen de cada conversación, para que la bandeja salga de una sola consulta.
create table if not exists public.whatsapp_conversaciones (
  id                       text primary key,     -- id de la conversación en WATI
  telefono_norm            text,
  nombre                   text,
  lead_id                  uuid references public.leads (id) on delete set null,
  ultimo_texto             text,
  ultimo_enviado           boolean,
  ultimo_at                timestamptz,
  -- Desde cuándo el cliente espera respuesta (null = ya le respondieron).
  esperando_desde          timestamptz,
  respondida               boolean not null default false,
  actualizado_wati         timestamptz,
  sincronizado_at          timestamptz not null default now()
);

create index if not exists whatsapp_conversaciones_ultimo_idx on public.whatsapp_conversaciones (ultimo_at desc);
create index if not exists whatsapp_conversaciones_lead_idx on public.whatsapp_conversaciones (lead_id);

alter table public.whatsapp_conversaciones enable row level security;
revoke all on table public.whatsapp_conversaciones from public, anon, authenticated;
grant all on table public.whatsapp_conversaciones to service_role;
