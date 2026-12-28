import "server-only";
import { getSupabase } from "@/lib/supabase";
import { enviarTelegram } from "@/lib/telegram";
import { etiquetaRamo } from "@/lib/panel/etiquetas";
import { ramoDeTexto } from "@/lib/panel/whatsapp-leads";
import { ErrorWati, enviarTexto, mensajesDe, telefonoDeContacto, telefonoNorm, todasLasConversaciones, watiConfigurado, type MensajeWati } from "@/lib/wati";
import { alertarAdmin } from "@/lib/alertas";

// Sincronización de WhatsApp (WATI) con la base de datos. Para que nada de lo
// que entra al número de la empresa se pierda:
//  1. Guarda una copia de cada mensaje (tabla whatsapp_mensajes).
//  2. Crea el lead (con código JP) de cada cliente nuevo que escribe. Queda sin
//     asesor hasta que alguien lo toma en la pestaña WhatsApp; se avisa al equipo.
//  3. Marca el lead como contactado cuando la empresa le responde, desde el
//     panel o desde WATI.
// Cupo de la API de WATI: es mensual (Growth 10.000 llamadas) y se agotó el
// 9-dic-2026 revisando cada minuto. Por eso:
//  - Lo normal entra por el webhook de WATI (guardarDesdeWebhook): el aviso
//    trae el mensaje y se guarda sin llamar a la API.
//  - Fuera de eso, la API solo se usa cuando alguien escribe (pedir
//    autorización) o cuando el equipo envía desde el panel.
//  - Revisión completa de respaldo (lista de conversaciones + las que
//    cambiaron) UNA VEZ AL DÍA: la primera vez que corre el cron en horario
//    hábil (L–V desde las 8 a. m. Bogotá). WHATSAPP_REVISAR_CADA_MIN cambia la
//    frecuencia (en minutos); 0 la apaga.
//  - Lo que se envía desde el panel también llega por el webhook
//    (sessionMessageSent): no se vuelve a leer de la API.
//  - Si WATI responde 429, nadie le vuelve a pedir nada en ESPERA_429_SEG.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Números del equipo o de pruebas (WHATSAPP_IGNORAR="3001234567,3109876543"):
// sus mensajes se archivan igual, pero nunca se vuelven lead ni avisan al grupo.
// Desde cuándo un chat puede volverse lead (WHATSAPP_LEADS_DESDE, fecha ISO).
// Conversaciones viejas sin mensajes nuevos del cliente no crean leads: el
// panel arrancó de cero el 9-dic-2026. Sin la variable, no hay límite.
function leadsDesde(): number {
  return Date.parse(process.env.WHATSAPP_LEADS_DESDE || "") || 0;
}

function numeroIgnorado(norm: string): boolean {
  return (process.env.WHATSAPP_IGNORAR || "")
    .split(",")
    .some((t) => telefonoNorm(t.trim()) === norm);
}

// Ley 1581: a quien escribe por primera vez se le pide autorización de datos.
// Solo con WHATSAPP_PEDIR_AUTORIZACION=1 (en el ambiente publicado): así una
// copia local del sistema nunca le escribe a un cliente real.
const pedirAutorizacion = () => process.env.WHATSAPP_PEDIR_AUTORIZACION === "1";
const SI = /^\s*(s[ií]+|acepto|autorizo|de acuerdo|ok|dale|claro)(?=$|[\s,.!¡?👍])/iu;

function textoAutorizacion(nombre: string) {
  const primer = (nombre || "").trim().split(/\s+/)[0];
  const sitio = process.env.SITE_URL || "https://vantrust.com.co";
  return [
    `Hola${primer ? ` ${primer}` : ""}, gracias por escribir a Vantrust Agencia de Seguros. 👋`,
    "",
    `Para asesorarte necesitamos tu autorización para tratar tus datos personales según nuestra política de tratamiento de datos (Ley 1581 de 2012): ${sitio}/politica-privacidad`,
    "",
    "Responde *SÍ* para continuar y un asesor te atiende en breve.",
  ].join("\n");
}

let corriendo: Promise<ResumenSync> | null = null;
let ultima = 0;

// Candado en Postgres (tomar_bloqueo): el webhook y el cron pueden caer en
// copias distintas del servidor, y si sincronizan a la vez un cliente nuevo
// puede quedar con dos leads. Vence solo a los 6 min (más que los 5 min que
// Vercel deja vivir una función) por si el proceso muere sin soltarlo, y se
// renueva mientras la sincronización sigue avanzando.
const CANDADO = "whatsapp_sync";
const CANDADO_SEG = 360;
const RENOVAR_CADA_MS = 60_000;
const PAUSA = "whatsapp_sync_pausa";
const REVISAR_CADA_MIN = Number(process.env.WHATSAPP_REVISAR_CADA_MIN ?? 24 * 60) || 0;
const PAUSA_SEG = Math.max(50, REVISAR_CADA_MIN * 60 - 10);

/** Lunes a viernes de 8 a. m. a 6 p. m. en Bogotá (UTC-5, sin horario de verano). */
function horarioHabil(ahora = new Date()): boolean {
  const bogota = new Date(ahora.getTime() - 5 * 60 * 60_000);
  const dia = bogota.getUTCDay();
  const hora = bogota.getUTCHours();
  return dia >= 1 && dia <= 5 && hora >= 8 && hora < 18;
}
const ESPERA_429_SEG = 15 * 60;
// Cupo del mes agotado ("API usage limit exceeded"): WATI lo restablece el día
// 1. Hasta entonces no se intenta (vuelve sola el 1 a las 8 a. m. Bogotá).
function segundosHastaElDia1(ahora = new Date()): number {
  const bogota = new Date(ahora.getTime() - 5 * 60 * 60_000);
  const dia1 = Date.UTC(bogota.getUTCFullYear(), bogota.getUTCMonth() + 1, 1, 8 + 5);
  return Math.max(60, Math.round((dia1 - ahora.getTime()) / 1000));
}

/** 429 de WATI. Con `cupo` true es el cupo mensual, no un exceso de velocidad. */
export function esLimiteWati(e: unknown): e is ErrorWati {
  return e instanceof ErrorWati && e.status === 429;
}
const esCupoAgotado = (e: ErrorWati) => /usage limit/i.test(e.message);

export interface ResumenSync {
  conversaciones: number;
  revisadas: number;
  mensajesNuevos: number;
  leadsCreados: number;
  contactados: number;
  /** true si no corrió porque otra copia del servidor ya estaba sincronizando. */
  enOtraCopia?: boolean;
}

/**
 * Revisión completa de respaldo. Si ya hay una en curso, espera esa; como
 * mucho una cada `cadaMs` en esta copia y una cada PAUSA_SEG entre todas.
 */
export function sincronizarWhatsApp(cadaMs = 8_000): Promise<ResumenSync> {
  const vacio: ResumenSync = { conversaciones: 0, revisadas: 0, mensajesNuevos: 0, leadsCreados: 0, contactados: 0 };
  if (!watiConfigurado() || !getSupabase()) return Promise.resolve(vacio);
  if (!REVISAR_CADA_MIN || !horarioHabil()) return Promise.resolve(vacio);
  if (corriendo) return corriendo;
  if (Date.now() - ultima < cadaMs) return Promise.resolve(vacio);
  ultima = Date.now();
  corriendo = conCandado(vacio, (renovar) => correr(renovar))
    .catch(async (e) => {
      // El 429 ya se avisó (una vez al día) donde se detectó.
      if (!esLimiteWati(e)) await alertarAdmin("WhatsApp: la sincronización con WATI falló", e);
      throw e;
    })
    .finally(() => {
      corriendo = null;
    });
  return corriendo;
}

export type ResultadoManual = ResumenSync & { limite?: "cupo" | "velocidad"; espera?: boolean };

const MANUAL = "whatsapp_traer_manual";
const MANUAL_SEG = 60;

/**
 * Botón "Traer mensajes" del panel: revisión completa ya, sin importar el
 * horario ni la pausa diaria. Como mucho una por minuto entre todos, para no
 * gastar el cupo de WATI a punta de clics.
 */
export async function traerAhora(): Promise<ResultadoManual> {
  const vacio: ResumenSync = { conversaciones: 0, revisadas: 0, mensajesNuevos: 0, leadsCreados: 0, contactados: 0 };
  if (!watiConfigurado() || !getSupabase()) return vacio;
  if (corriendo) return corriendo;
  const { data: libre } = await getSupabase()!.rpc("tomar_bloqueo", { p_nombre: MANUAL, p_segundos: MANUAL_SEG, p_dueno: crypto.randomUUID() });
  if (libre === false) return { ...vacio, espera: true };
  ultima = Date.now();
  corriendo = conCandado(vacio, (renovar) => correr(renovar), true).finally(() => {
    corriendo = null;
  });
  try {
    return await corriendo;
  } catch (e) {
    if (esLimiteWati(e)) return { ...vacio, limite: esCupoAgotado(e) ? "cupo" : "velocidad" };
    await alertarAdmin("WhatsApp: «Traer mensajes» falló", e);
    throw e;
  }
}

/** true si WATI dijo 429 hace poco: entonces no se le pide nada. */
async function en429(): Promise<boolean> {
  const { data: actual } = await getSupabase()!.from("bloqueos").select("hasta, dueno").eq("nombre", PAUSA).maybeSingle();
  return Boolean(actual && actual.dueno === DUENO_429 && Date.parse(actual.hasta as string) > Date.now());
}

/**
 * Pausa global entre revisiones completas: se toma al empezar y dura
 * PAUSA_SEG. La de un 429 lleva dueño DUENO_429 y frena también lo demás.
 */
async function enPausaLibre(dueno: string, forzar: boolean): Promise<boolean> {
  const db = getSupabase()!;
  // Forzado = alguien del equipo apretó "Traer mensajes": se intenta aunque haya pausa.
  if (forzar) return true;
  if (await en429()) return false;
  const { data, error } = await db.rpc("tomar_bloqueo", { p_nombre: PAUSA, p_segundos: PAUSA_SEG, p_dueno: dueno });
  if (error) {
    console.error("WhatsApp sync: no se pudo consultar la pausa:", error.message);
    return true;
  }
  return data === true;
}

const DUENO_429 = "00000000-0000-0000-0000-000000000429";

async function pausar(segundos: number, motivo: "429") {
  const { error } = await getSupabase()!
    .from("bloqueos")
    .upsert({ nombre: PAUSA, hasta: new Date(Date.now() + segundos * 1000).toISOString(), dueno: motivo === "429" ? DUENO_429 : null }, { onConflict: "nombre" });
  if (error) console.error("WhatsApp sync: no se pudo guardar la pausa:", error.message);
}

/** true si el candado es nuestro. Si la base no responde a esto, se sigue (el freno en memoria queda). */
async function tomarCandado(dueno: string): Promise<boolean> {
  const { data, error } = await getSupabase()!.rpc("tomar_bloqueo", { p_nombre: CANDADO, p_segundos: CANDADO_SEG, p_dueno: dueno });
  if (error || typeof data !== "boolean") {
    console.error("WhatsApp sync: no se pudo consultar el candado:", error?.message ?? data);
    return true;
  }
  return data;
}

async function conCandado(
  vacio: ResumenSync,
  trabajo: (renovar: () => Promise<void>) => Promise<ResumenSync>,
  forzar = false
): Promise<ResumenSync> {
  const dueno = crypto.randomUUID();
  if (!(await enPausaLibre(dueno, forzar))) return { ...vacio, enOtraCopia: true };
  if (!(await tomarCandado(dueno))) return { ...vacio, enOtraCopia: true };
  let renovado = Date.now();
  const renovar = async () => {
    if (Date.now() - renovado < RENOVAR_CADA_MS) return;
    renovado = Date.now();
    await tomarCandado(dueno);
  };
  try {
    return await trabajo(renovar);
  } catch (e) {
    // Límite de WATI: nadie vuelve a pedir nada en un buen rato, y se avisa una vez al día.
    if (esLimiteWati(e)) {
      const cupo = esCupoAgotado(e);
      await pausar(cupo ? segundosHastaElDia1() : ESPERA_429_SEG, "429");
      if (cupo)
        await alertarAdmin(
          "WhatsApp: se acabó el cupo del mes de la API de WATI",
          "Los mensajes nuevos siguen entrando al panel por el webhook (si está configurado en WATI). La revisión diaria queda apagada hasta el día 1 del mes, cuando WATI restablece el cupo.",
          24 * 60 * 60_000
        );
    }
    throw e;
  } finally {
    const { error } = await getSupabase()!.rpc("soltar_bloqueo", { p_nombre: CANDADO, p_dueno: dueno });
    if (error) console.error("WhatsApp sync: no se pudo soltar el candado (vence solo):", error.message);
  }
}

/** Lo que trae un aviso del webhook de WATI (solo los campos que se usan). */
export interface AvisoWati {
  eventType?: string;
  id?: string;
  whatsappMessageId?: string;
  conversationId?: string;
  waId?: string;
  senderName?: string;
  text?: string | null;
  type?: string;
  owner?: boolean;
  created?: string;
  timestamp?: string | number;
  operatorName?: string | null;
  statusString?: string | null;
}

const EVENTOS_RECIBIDO = new Set(["message", "newContactMessageReceived"]);
const EVENTOS_ENVIADO = new Set(["sessionMessageSent", "sessionMessageSent_v2", "templateMessageSent", "templateMessageSent_v2"]);

/**
 * Guarda el mensaje que trae un aviso del webhook, sin llamar a la API de WATI.
 * Devuelve false si el aviso no es un mensaje (estados, etc.) o le faltan datos.
 */
export async function guardarDesdeWebhook(a: AvisoWati): Promise<boolean> {
  const tipoEvento = a.eventType || "";
  const recibido = EVENTOS_RECIBIDO.has(tipoEvento);
  if (!recibido && !EVENTOS_ENVIADO.has(tipoEvento)) return false;
  const convId = a.conversationId;
  const id = a.id || a.whatsappMessageId;
  if (!convId || !id || !getSupabase()) return false;

  const ts = typeof a.timestamp === "number" || /^\d+$/.test(String(a.timestamp ?? "")) ? new Date(Number(a.timestamp) * 1000).toISOString() : "";
  const fecha = a.created || ts || (a.timestamp ? String(a.timestamp) : "") || new Date().toISOString();
  const mensaje: MensajeWati = {
    id,
    texto: a.text ?? "",
    tipo: a.type || "text",
    enviado: recibido ? false : a.owner ?? true,
    fecha: Number.isNaN(Date.parse(fecha)) ? new Date().toISOString() : new Date(fecha).toISOString(),
    estado: a.statusString ?? null,
    operador: a.operatorName ?? null,
    evento: "message",
    error: null,
  };

  const db = getSupabase()!;
  const { data: g } = await db.from("whatsapp_conversaciones").select("telefono_norm, nombre, ultimo_at").eq("id", convId).maybeSingle();
  const norm = telefonoNorm(a.waId || "") || ((g?.telefono_norm as string) || "");
  // El nombre del contacto solo viene en lo que escribe el cliente.
  const nombre = (recibido ? a.senderName : "") || (g?.nombre as string) || "";
  const hasta = g?.ultimo_at ? Date.parse(g.ultimo_at as string) : 0;
  const r: ResumenSync = { conversaciones: 1, revisadas: 1, mensajesNuevos: 0, leadsCreados: 0, contactados: 0 };

  // Mismo candado que la revisión completa: dos avisos del mismo cliente nuevo
  // no deben crear dos leads. Si está ocupado, se reintenta unos segundos.
  const dueno = crypto.randomUUID();
  for (let i = 0; i < 10 && !(await tomarCandado(dueno)); i++) await new Promise((ok) => setTimeout(ok, 1500));
  try {
    await procesarMensajes(convId, norm, nombre, [mensaje], r, hasta, new Date().toISOString());
  } finally {
    await getSupabase()!.rpc("soltar_bloqueo", { p_nombre: CANDADO, p_dueno: dueno });
  }
  return true;
}

async function correr(renovar: () => Promise<void>): Promise<ResumenSync> {
  const db = getSupabase()!;
  const r: ResumenSync = { conversaciones: 0, revisadas: 0, mensajesNuevos: 0, leadsCreados: 0, contactados: 0 };
  const conversaciones = await todasLasConversaciones();
  r.conversaciones = conversaciones.length;
  if (!conversaciones.length) return r;

  // Solo se piden los mensajes de las conversaciones que cambiaron en WATI.
  const { data: resumenes } = await db
    .from("whatsapp_conversaciones")
    .select("id, ultimo_at, actualizado_wati")
    .in("id", conversaciones.map((c) => c.id));
  // Se compara con la fecha de WATI que se guardó la última vez (no con la del
  // último mensaje: WATI la mueve también por estados, asignaciones, etc.).
  const guardadas = new Map((resumenes ?? []).map((g) => [g.id as string, g]));

  for (const conv of conversaciones) {
    const g = guardadas.get(conv.id);
    const vistoWati = g?.actualizado_wati ? Date.parse(g.actualizado_wati as string) : NaN;
    if (g && conv.actualizado && Date.parse(conv.actualizado) <= vistoWati) continue;
    const guardado = g?.ultimo_at ? Date.parse(g.ultimo_at as string) : undefined;
    r.revisadas++;
    await renovar();
    try {
      await sincronizarConversacion(conv.id, conv.contactoId, conv.nombre, r, guardado, conv.actualizado);
    } catch (e) {
      if (e instanceof ErrorWati && e.status === 429) throw e;
      console.error("WhatsApp sync conversación", conv.id, e);
      await alertarAdmin("WhatsApp: no se pudo guardar una conversación", e);
    }
  }
  return r;
}

/**
 * Segunda comprobación justo antes de crear un lead de WhatsApp: la conversación
 * ya tiene lead o el teléfono ya tiene uno. Defensa extra además del candado.
 */
async function leadYaCreado(convId: string, norm: string): Promise<string | null> {
  const db = getSupabase()!;
  const { data: conv } = await db.from("whatsapp_conversaciones").select("lead_id").eq("id", convId).maybeSingle();
  if (conv?.lead_id) return conv.lead_id as string;
  const { data: lead } = await db
    .from("leads")
    .select("id")
    .eq("telefono_norm", norm)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (lead?.id as string | undefined) ?? null;
}

async function sincronizarConversacion(
  convId: string,
  contactoId: string | null,
  nombre: string,
  r: ResumenSync,
  guardadoHasta: number | undefined,
  actualizadoWati: string | null
) {
  const db = getSupabase()!;
  // Hasta 10 páginas de 100 hacia atrás, o hasta lo que ya estaba guardado.
  const mensajes = await mensajesDe(convId, { paginas: 10, hasta: guardadoHasta });
  if (!mensajes.length) {
    // Sin mensajes: se anota igual para no volver a pedirla hasta que cambie.
    const { error } = await db
      .from("whatsapp_conversaciones")
      .upsert({ id: convId, nombre: nombre || null, actualizado_wati: actualizadoWati, sincronizado_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) throw new Error(`guardar conversación vacía: ${error.message}`);
    return;
  }
  const telefono = contactoId ? await telefonoDeContacto(contactoId) : "";
  await procesarMensajes(convId, telefonoNorm(telefono), nombre, mensajes, r, guardadoHasta, actualizadoWati);
}

/**
 * Archiva mensajes de una conversación, crea o actualiza el lead y el resumen
 * de la bandeja. `guardadoHasta` definido = solo llegan los mensajes nuevos
 * (lo anterior ya está en la base y se respeta).
 */
async function procesarMensajes(
  convId: string,
  norm: string,
  nombre: string,
  mensajes: MensajeWati[],
  r: ResumenSync,
  guardadoHasta: number | undefined,
  actualizadoWati: string | null
) {
  const db = getSupabase()!;
  const incremental = guardadoHasta !== undefined;

  // Lead del cliente: el más reciente con ese teléfono; si no hay, se crea.
  let leadId: string | null = null;
  if (norm.length === 10 && !numeroIgnorado(norm)) {
    const { data: lead } = await db
      .from("leads")
      .select("id, primer_contacto_at, etapa, referencia, autorizacion_datos, created_at")
      .eq("telefono_norm", norm)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const primeroDelCliente = mensajes.find((m) => !m.enviado && m.texto);
    // Para crear un lead nuevo solo cuenta lo que el cliente escribió desde el arranque.
    const desde = leadsDesde();
    const primeroNuevo = mensajes.find((m) => !m.enviado && m.texto && Date.parse(m.fecha) >= desde);
    if (lead) {
      leadId = lead.id as string;
      // ¿Respondió SÍ después de que se le pidió la autorización?
      if (!lead.autorizacion_datos) {
        const { data: pedida } = await db
          .from("lead_eventos")
          .select("created_at")
          .eq("lead_id", leadId)
          .contains("detalle", { autorizacion_pedida: true })
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        const si = pedida && mensajes.find((m) => !m.enviado && Date.parse(m.fecha) > Date.parse(pedida.created_at as string) && SI.test(m.texto));
        if (si) {
          await db.from("leads").update({ autorizacion_datos: true, autorizacion_at: si.fecha }).eq("id", leadId);
          await db.from("lead_eventos").insert({
            lead_id: leadId,
            tipo: "nota",
            nota: `Autorizó el tratamiento de datos por WhatsApp: “${si.texto.slice(0, 80)}”`,
            detalle: { autorizacion: "whatsapp" },
            created_at: si.fecha,
          });
        }
      }
      // ¿La empresa ya le respondió? Primer mensaje enviado después del primero del cliente.
      // Si solo llegaron mensajes nuevos, lo del cliente pudo quedar antes: cuenta desde que existe el lead.
      const desdeCliente = primeroDelCliente?.fecha ?? (incremental ? (lead.created_at as string) : null);
      if (!lead.primer_contacto_at && desdeCliente) {
        const respuesta = mensajes.find((m) => m.enviado && Date.parse(m.fecha) >= Date.parse(desdeCliente));
        if (respuesta) {
          await db
            .from("leads")
            .update({
              primer_contacto_at: respuesta.fecha,
              ultimo_contacto_at: respuesta.fecha,
              ...(lead.etapa === "nuevo" ? { etapa: "contactado" } : {}),
            })
            .eq("id", leadId)
            .is("primer_contacto_at", null);
          await db.from("lead_eventos").insert({
            lead_id: leadId,
            tipo: "whatsapp",
            nota: "Respondido por WhatsApp (WATI).",
            detalle: { via: "wati", operador: respuesta.operador },
            created_at: respuesta.fecha,
          });
          r.contactados++;
        }
      }
    } else if (primeroNuevo && (leadId = await leadYaCreado(convId, norm))) {
      // Otra sincronización lo creó mientras se leían los mensajes: se usa ese.
    } else if (primeroNuevo) {
      const ramo = ramoDeTexto(primeroNuevo.texto);
      const { data: nuevo, error } = await db
        .from("leads")
        .insert({
          estado: "completo",
          nombre: (nombre || "Cliente de WhatsApp").slice(0, 120),
          telefono: norm,
          tipo_seguro: ramo,
          mensaje: `WhatsApp: ${primeroNuevo.texto.slice(0, 900)}`,
          fuente: "whatsapp_entrante",
          detalles: { Canal: "WhatsApp (WATI)" },
          // Escribió él por WhatsApp: la autorización (Ley 1581) se pide en la conversación.
          autorizacion_datos: false,
          created_at: primeroNuevo.fecha,
        })
        .select("id, referencia")
        .single();
      if (error || !nuevo) throw new Error(`crear lead: ${error?.message}`);
      leadId = nuevo.id as string;
      r.leadsCreados++;
      if (pedirAutorizacion()) {
        try {
          await enviarTexto(convId, textoAutorizacion(nombre));
          await db.from("lead_eventos").insert({
            lead_id: leadId,
            tipo: "nota",
            nota: "Se le pidió por WhatsApp la autorización de datos (Ley 1581).",
            detalle: { autorizacion_pedida: true },
          });
        } catch (e) {
          await alertarAdmin("WhatsApp: no se pudo pedir la autorización de datos", e);
        }
      }
      // Al grupo del equipo: queda "por contactar" hasta que alguien lo tome.
      const base = process.env.SITE_URL || "";
      await enviarTelegram(
        [
          `💬 <b>Nuevo WhatsApp</b> · ${esc(nuevo.referencia as string)} · sin asesor`,
          ``,
          `<b>${esc(nombre || "Cliente")}</b> · ${esc(etiquetaRamo(ramo))}`,
          `“${esc(primeroNuevo.texto.slice(0, 200))}”`,
          base ? `\n👉 <a href="${base}/panel/whatsapp?chat=${encodeURIComponent(convId)}">Tomarlo en el panel</a>` : "",
        ]
          .filter(Boolean)
          .join("\n")
      ).catch((e) => console.error("Telegram WhatsApp nuevo:", e));
    }
  }

  // Copia de cada mensaje (si ya estaba, se actualiza su estado: entregado, leído…).
  const filas = mensajes.map((m) => ({
    id: m.id,
    conversation_id: convId,
    telefono_norm: norm || null,
    lead_id: leadId,
    enviado: m.enviado,
    texto: m.texto || null,
    tipo: m.tipo,
    operador: m.operador,
    estado: m.estado,
    fecha: m.fecha,
  }));
  const { data: previos } = await db.from("whatsapp_mensajes").select("id").in("id", filas.map((f) => f.id));
  const ya = new Set((previos ?? []).map((p) => p.id as string));
  r.mensajesNuevos += filas.filter((f) => !ya.has(f.id)).length;
  const { error } = await db.from("whatsapp_mensajes").upsert(filas, { onConflict: "id" });
  if (error) throw new Error(`guardar mensajes: ${error.message}`);

  // Resumen para la bandeja: último mensaje y desde cuándo espera el cliente.
  const previa = incremental
    ? (await db.from("whatsapp_conversaciones").select("respondida, ultimo_texto, ultimo_enviado, ultimo_at, esperando_desde").eq("id", convId).maybeSingle()).data
    : null;
  let ultimo = mensajes[mensajes.length - 1];
  // Un aviso que llega tarde no reemplaza a un mensaje más nuevo ya guardado.
  const previoMasNuevo = Boolean(previa?.ultimo_at && Date.parse(previa.ultimo_at as string) > Date.parse(ultimo.fecha));
  if (previoMasNuevo) {
    ultimo = { ...ultimo, texto: (previa!.ultimo_texto as string) ?? "", enviado: Boolean(previa!.ultimo_enviado), fecha: previa!.ultimo_at as string };
  }
  let esperandoDesde: string | null = null;
  if (previoMasNuevo) {
    esperandoDesde = (previa!.esperando_desde as string | null) ?? null;
  } else if (!ultimo.enviado) {
    const ultimoEnviado = [...mensajes].reverse().find((m) => m.enviado);
    const corte = ultimoEnviado ? Date.parse(ultimoEnviado.fecha) : -Infinity;
    esperandoDesde = mensajes.find((m) => !m.enviado && Date.parse(m.fecha) > corte)?.fecha ?? ultimo.fecha;
    // Seguía esperando desde antes y nadie le ha respondido: se conserva esa hora.
    if (!ultimoEnviado && previa?.esperando_desde && previa.ultimo_enviado === false) esperandoDesde = previa.esperando_desde as string;
  }
  const primeroCliente = mensajes.find((m) => !m.enviado);
  let respondida = Boolean(primeroCliente && mensajes.some((m) => m.enviado && Date.parse(m.fecha) >= Date.parse(primeroCliente.fecha)));
  // Si en esta pasada solo se leyeron los mensajes nuevos, se conserva lo que ya se sabía.
  if (!respondida && incremental) respondida = Boolean(previa?.respondida) || mensajes.some((m) => m.enviado);
  const { error: e2 } = await db.from("whatsapp_conversaciones").upsert(
    {
      id: convId,
      telefono_norm: norm || null,
      nombre: nombre || null,
      // Sin teléfono en esta pasada no se sabe el lead: se deja el que tenía.
      ...(leadId || !incremental ? { lead_id: leadId } : {}),
      ultimo_texto: (ultimo.texto || `[${ultimo.tipo}]`).slice(0, 300),
      ultimo_enviado: ultimo.enviado,
      ultimo_at: ultimo.fecha,
      esperando_desde: esperandoDesde,
      respondida,
      actualizado_wati: actualizadoWati,
      sincronizado_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );
  if (e2) throw new Error(`guardar conversación: ${e2.message}`);
}
