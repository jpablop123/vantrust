-- Estado compartido entre las copias del servidor (Vercel corre varias a la
-- vez y la memoria de cada una no se ve desde las otras):
--  · limites: contador por clave en una ventana fija (envíos por IP, mismo
--    celular una vez cada 10 min…). consumir_limite() es una sola sentencia.
--  · bloqueos: candado con vencimiento (lease). Sirve para que la sincronización
--    de WhatsApp no corra dos veces a la vez y para frenar alertas repetidas.
-- No se usan advisory locks: Supabase va por PostgREST con conexiones
-- compartidas, y un candado de sesión quedaría pegado a una conexión ajena.

create table if not exists public.limites (
  clave   text primary key,
  vence   timestamptz not null,
  conteo  int not null default 1
);

create index if not exists limites_vence_idx on public.limites (vence);

alter table public.limites enable row level security;
revoke all on public.limites from anon, authenticated;

-- true si la clave todavía puede pasar (y registra el intento). Ventana fija:
-- la primera llamada abre la ventana de p_ventana_seg; dentro de ella pasan
-- como mucho p_max. El upsert bloquea la fila, así que dos llamadas a la vez
-- con la misma clave se ordenan y cuentan bien. En el `set` las referencias a
-- `l.` son los valores de antes de actualizar.
create or replace function public.consumir_limite(p_clave text, p_max int, p_ventana_seg int)
returns boolean
language plpgsql as $$
declare
  v_conteo int;
begin
  insert into public.limites as l (clave, vence, conteo)
  values (p_clave, now() + make_interval(secs => p_ventana_seg), 1)
  on conflict (clave) do update
    set conteo = case when l.vence <= now() then 1 else l.conteo + 1 end,
        vence  = case when l.vence <= now() then excluded.vence else l.vence end
  returning conteo into v_conteo;

  -- Limpieza ocasional (≈1 de cada 50 llamadas) para que la tabla no crezca sin fin.
  if random() < 0.02 then
    delete from public.limites where vence < now() - interval '1 hour';
  end if;

  return v_conteo <= p_max;
end;
$$;

revoke all on function public.consumir_limite(text, int, int) from public, anon, authenticated;
grant execute on function public.consumir_limite(text, int, int) to service_role;

create table if not exists public.bloqueos (
  nombre  text primary key,
  hasta   timestamptz not null,
  dueno   uuid
);

alter table public.bloqueos enable row level security;
revoke all on public.bloqueos from anon, authenticated;

-- true si se consiguió el candado por p_segundos. Si otro lo tiene y no ha
-- vencido, false. Si el proceso que lo tenía murió, el candado vence solo.
-- p_dueno (opcional) identifica a quien lo tomó: solo él lo suelte y él mismo
-- puede renovarlo (alargar el vencimiento) mientras sigue trabajando.
create or replace function public.tomar_bloqueo(p_nombre text, p_segundos int, p_dueno uuid default null)
returns boolean
language plpgsql as $$
declare
  v_ok boolean;
begin
  insert into public.bloqueos as b (nombre, hasta, dueno)
  values (p_nombre, now() + make_interval(secs => p_segundos), p_dueno)
  on conflict (nombre) do update
    set hasta = excluded.hasta, dueno = excluded.dueno
    where b.hasta <= now()
       or (p_dueno is not null and b.dueno = p_dueno)
  returning true into v_ok;

  if random() < 0.02 then
    delete from public.bloqueos where hasta < now() - interval '1 day';
  end if;

  return coalesce(v_ok, false);
end;
$$;

revoke all on function public.tomar_bloqueo(text, int, uuid) from public, anon, authenticated;
grant execute on function public.tomar_bloqueo(text, int, uuid) to service_role;

-- Suelta el candado. Con p_dueno solo lo suelta si sigue siendo de ese dueño
-- (si ya venció y otro lo tomó, no se le quita).
create or replace function public.soltar_bloqueo(p_nombre text, p_dueno uuid default null)
returns void
language sql as $$
  delete from public.bloqueos
   where nombre = p_nombre
     and (p_dueno is null or dueno = p_dueno);
$$;

revoke all on function public.soltar_bloqueo(text, uuid) from public, anon, authenticated;
grant execute on function public.soltar_bloqueo(text, uuid) to service_role;
