# Arquitectura de Vantrust

Patrón: **arquitectura en capas** (monolito en Next.js), con una **cola de avisos** para lo que puede ir después. Referencia: *Software Architecture Patterns*, Mark Richards (O'Reilly), capítulos 1 y 2.

## Capas

| Capa | Carpeta | Hace | No hace |
|---|---|---|---|
| Presentación | `src/app/**` (páginas, acciones `"use server"`, rutas `/api`) y `src/components/**` | Lee la sesión y el formulario, valida el formato de entrada, refresca pantallas (`revalidatePath`) y responde | No consulta tablas ni decide reglas de negocio |
| Negocio | `src/lib/panel/**`, `src/lib/leads/**`, `src/lib/avisos/**` | Reglas: quién puede hacer qué, cómo cambia un lead de etapa, a quién se asigna, qué se avisa | No sabe de formularios ni de pantallas |
| Datos | Cliente de Supabase (`src/lib/supabase.ts`) y `src/lib/panel/paginar.ts` | Leer y escribir en Postgres | |
| Base de datos | `supabase/migrations/**` | Tablas y lo que debe ser atómico: `asignar_lead`, `nueva_referencia_web`, `guardar_accion_lead`, `reasignar_masivo`, `guardar_comision`, `tomar_avisos`, `panel_carga`, y el estado compartido entre servidores (`consumir_limite`, `tomar_bloqueo`/`soltar_bloqueo`) | |

**Capas cerradas.** La presentación siempre pasa por la capa de negocio. `npm run capas` falla si `src/app` o `src/components` usan `.from(` o `.rpc(` directamente.

**Excepciones abiertas, a propósito:**
- El inicio de sesión (`src/app/panel/acciones.ts`, `auth/callback`) usa Supabase Auth directo, porque es manejo de sesión y no regla de negocio.
- Las reglas que deben ser atómicas viven en SQL (por ejemplo `asignar_lead` con su candado), y la capa de negocio solo las llama.

**Defensa en profundidad.** Las funciones de negocio reciben al miembro y vuelven a comprobar su rol (por ejemplo, `administracion.ts` exige admin), aunque la acción ya lo haya hecho.

## Dónde está cada regla

| Regla | Archivo |
|---|---|
| Etapas del lead (contacto, cotizado, ganado, perdido, reabrir) | Validación en `src/lib/panel/acciones-lead.ts` (+ `reglas.ts`); escritura atómica en `guardar_accion_lead` (lead + renovación + historial, todo o nada) |
| Reasignar, equipo, contraseñas temporales | `src/lib/panel/administracion.ts` (mover en bloque: `reasignar_masivo`) |
| Comisiones | `src/lib/panel/comisiones.ts` (`guardar_comision`) |
| Registro de cambios del admin (comisiones, equipo, contraseñas generadas) | Tabla `auditoria_admin` vía `src/lib/panel/auditoria.ts`. Nunca guarda contraseñas |
| Límites anti-spam y frenos de alertas | `src/lib/limite.ts`, `src/lib/alertas.ts` (en Postgres, con respaldo en memoria si la base no responde) |
| Llamadas a servicios externos | Con límite de 10 s (`src/lib/externo.ts`); WATI 12 s |
| Clave de los crons | `src/lib/cron-auth.ts` (comparación de tiempo constante) |
| WhatsApp: enviar, tomar cliente, bandeja | `src/lib/panel/whatsapp-leads.ts`, `whatsapp-bandeja.ts`, `whatsapp-sync.ts` |
| Guardar leads y renovaciones de la web | `src/lib/leads/guardar.ts`, `src/lib/leads/renovacion.ts` |
| Historial del lead (`lead_eventos`) | `src/lib/panel/eventos.ts` desde TypeScript; las funciones atómicas (`asignar_lead`, `guardar_accion_lead`, `reasignar_masivo`) lo escriben dentro de su propia transacción |
| Asignación | `asignar_lead` (SQL) vía `src/lib/panel/asignacion.ts` |

## Cola de avisos (topología mediador, cap. 2)

Al entrar un lead, lo único que debe pasar sí o sí antes de responder es **guardarlo**. Todo lo demás es un evento que puede ir después y reintentarse:

```
Formulario → /api/leads → guardar lead (atómico)
                        → avisar([...]) guarda en avisos_pendientes ← antes de responder
                        → responde "listo"
                        → after(): procesarAvisos
                             ├─ lead_telegram, lead_correo, lead_confirmacion, lead_sheets, lead_whatsapp_comercial, meta_capi
                             └─ asignar → avisar_asesor (tarea aparte: si Telegram falla no se reasigna)
Reintentos: /api/cron/avisos (pg_cron) y al abrir el panel.
```

- Entrega **al menos una vez**. En un caso raro, un aviso puede salir dos veces; nunca cero.
- `tomar_avisos` (SQL, `for update skip locked`) evita que dos servidores tomen el mismo aviso.
- **Para agregar un aviso nuevo:** un tipo en `Tareas` y su función en `MANEJADORES` (`src/lib/avisos/cola.ts`).
- Sin base de datos, o si guardar en la cola falla, los avisos se intentan una vez como antes. Nunca se pierde el lead por culpa de la cola.

## Varias copias del servidor

Vercel corre varias copias a la vez, así que nada que tenga que valer para todas vive en memoria. Los límites por IP y por celular, el freno de alertas (una cada 30 min) y el candado que impide dos sincronizaciones de WhatsApp a la vez viven en Postgres (`limites`, `bloqueos`). Si la base no responde, cada copia usa su memoria y nunca se bloquea un lead real (falla abierto). Lo que sigue en memoria son solo cachés y conexiones (cliente de Supabase, lista de chats de WATI por 20 s).

## Por qué no microservicios ni otros patrones

Con un equipo de 2 asesores y miles de leads, separar el sistema en servicios agregaría orquestación y fallas de red sin ganar nada (cap. 4). El cuello de botella de escala sería Postgres, mucho más allá del volumen actual (cap. 5). El patrón microkernel (cap. 3) sí encaja más adelante: las reglas por ramo de seguro podrían ser un módulo por ramo.
