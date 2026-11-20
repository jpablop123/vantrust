-- nueva_referencia_web() solo la usa la base de datos (valor por defecto de
-- leads.referencia y renovaciones.referencia). Con la clave pública no se
-- debe poder llamar: gastaría números JP.
revoke all on function public.nueva_referencia_web() from public, anon, authenticated;
grant execute on function public.nueva_referencia_web() to service_role;

-- El contador tampoco se toca desde fuera.
revoke all on sequence public.referencia_web_seq from public, anon, authenticated;
grant usage, select on sequence public.referencia_web_seq to service_role;
