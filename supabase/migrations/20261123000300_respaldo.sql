-- Respaldo diario (repo privado jpablop123/vantrust-respaldos, GitHub Actions).
-- Usa un usuario propio de solo lectura, `respaldo`, no la contraseña principal.
-- El usuario se crea a mano, una vez, con una contraseña aleatoria que solo
-- vive en el secreto SUPABASE_DB_URL de ese repo:
--
--   create role respaldo login password '<aleatoria>' bypassrls noinherit nocreatedb nocreaterole;
--   grant usage on schema public to respaldo;
--   grant select on all tables in schema public to respaldo;
--   grant select on all sequences in schema public to respaldo;
--   alter default privileges for role postgres in schema public grant select on tables to respaldo;
--   alter default privileges for role postgres in schema public grant select on sequences to respaldo;
--
-- bypassrls: todas las tablas tienen RLS sin políticas; sin esto la copia saldría vacía.
--
-- Supabase no deja dar permisos sobre el esquema auth, así que las cuentas del
-- panel salen por estas dos funciones, que solo puede llamar `respaldo`.

create or replace function public.respaldo_cuentas() returns setof auth.users
language sql stable security definer set search_path = '' as $$ select * from auth.users $$;

create or replace function public.respaldo_identidades() returns setof auth.identities
language sql stable security definer set search_path = '' as $$ select * from auth.identities $$;

revoke all on function public.respaldo_cuentas(), public.respaldo_identidades() from public, anon, authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'respaldo') then
    grant execute on function public.respaldo_cuentas(), public.respaldo_identidades() to respaldo;
  end if;
end $$;
