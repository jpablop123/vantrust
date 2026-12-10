import "server-only";
import { getSupabase } from "@/lib/supabase";
import { enviarTelegram } from "@/lib/telegram";
import { etiquetaRamo } from "@/lib/panel/etiquetas";
import { ramoDeTexto } from "@/lib/panel/whatsapp-leads";
import { ErrorWati, enviarTexto, mensajesDe, telefonoDeContacto, telefonoNorm, todasLasConversaciones, watiConfigurado } from "@/lib/wati";
import { alertarAdmin } from "@/lib/alertas";

// Sincronización de WhatsApp (WATI) con la base de datos. Para que nada de lo
// que entra al número de la empresa se pierda:
//  1. Guarda una copia de cada mensaje (tabla whatsapp_mensajes).
//  2. Crea el lead (con código JP) de cada cliente nuevo que escribe. Queda sin
//     asesor hasta que alguien lo toma en la pestaña WhatsApp; se avisa al equipo.
//  3. Marca el lead como contactado cuando la empresa le responde, desde el
//     panel o desde WATI.
// La corren el cron de cada minuto, el webhook de WATI y el envío desde el panel.
//
// Cuidado con el cupo de la API de WATI (se agotó el 9-dic-2026 con 429
// "API usage limit exceeded"): cada pasada lista todas las conversaciones, así
// que entre una y otra hay una pausa global (PAUSA_SEG) para todas las copias
// del servidor; si WATI responde 429 se espera ESPERA_429_SEG antes de volver
// a intentar. Una conversación solo se vuelve a leer si cambió en WATI.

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
const PAUSA_SEG = 50;
const ESPERA_429_SEG = 15 * 60;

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
 * Corre la sincronización. Si ya hay una en curso, espera esa; como mucho una
 * cada `cadaMs` en esta copia y una cada PAUSA_SEG entre todas. `forzar` se
 * salta la pausa normal (justo después de enviar un mensaje), no la de un 429.
 */
export function sincronizarWhatsApp(cadaMs = 8_000, forzar = false): Promise<ResumenSync> {
  const vacio: ResumenSync = { conversaciones: 0, revisadas: 0, mensajesNuevos: 0, leadsCreados: 0, contactados: 0 };
  if (!watiConfigurado() || !getSupabase()) return Promise.resolve(vacio);
  if (corriendo) return corriendo;
  if (Date.now() - ultima < cadaMs) return Promise.resolve(vacio);
  ultima = Date.now();
  corriendo = conCandado(vacio, forzar)
    .catch(async (e) => {
      await alertarAdmin("WhatsApp: la sincronización con WATI falló", e);
      throw e;
    })
    .finally(() => {
      corriendo = null;
    });
  return corriendo;
}

/**
 * Pausa global entre pasadas. La pausa normal se toma al empezar (dura
 * PAUSA_SEG); la de un 429 lleva dueño "429" y también frena los forzados.
 */
async function enPausaLibre(dueno: string, forzar: boolean): Promise<boolean> {
  const db = getSupabase()!;
  const { data: actual } = await db.from("bloqueos").select("hasta, dueno").eq("nombre", PAUSA).maybeSingle();
  const vigente = actual && Date.parse(actual.hasta as string) > Date.now();
  if (vigente && actual.dueno === DUENO_429) return false;
  if (forzar) return true;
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

async function conCandado(vacio: ResumenSync, forzar: boolean): Promise<ResumenSync> {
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
    return await correr(renovar);
  } catch (e) {
    // Cupo de WATI agotado: nadie vuelve a pedir nada en un buen rato.
    if (e instanceof ErrorWati && e.status === 429) await pausar(ESPERA_429_SEG, "429");
    throw e;
  } finally {
    const { error } = await getSupabase()!.rpc("soltar_bloqueo", { p_nombre: CANDADO, p_dueno: dueno });
    if (error) console.error("WhatsApp sync: no se pudo soltar el candado (vence solo):", error.message);
  }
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
  const norm = telefonoNorm(telefono);

  // Lead del cliente: el más reciente con ese teléfono; si no hay, se crea.
  let leadId: string | null = null;
  if (norm.length === 10 && !numeroIgnorado(norm)) {
    const { data: lead } = await db
      .from("leads")
      .select("id, primer_contacto_at, etapa, referencia, autorizacion_datos")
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
      if (!lead.primer_contacto_at && primeroDelCliente) {
        const respuesta = mensajes.find((m) => m.enviado && Date.parse(m.fecha) >= Date.parse(primeroDelCliente.fecha));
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
  const ultimo = mensajes[mensajes.length - 1];
  let esperandoDesde: string | null = null;
  if (!ultimo.enviado) {
    const ultimoEnviado = [...mensajes].reverse().find((m) => m.enviado);
    const corte = ultimoEnviado ? Date.parse(ultimoEnviado.fecha) : -Infinity;
    esperandoDesde = mensajes.find((m) => !m.enviado && Date.parse(m.fecha) > corte)?.fecha ?? ultimo.fecha;
  }
  const primeroCliente = mensajes.find((m) => !m.enviado);
  let respondida = Boolean(primeroCliente && mensajes.some((m) => m.enviado && Date.parse(m.fecha) >= Date.parse(primeroCliente.fecha)));
  // Si en esta pasada solo se leyeron los mensajes nuevos, se conserva lo que ya se sabía.
  if (!respondida && guardadoHasta) {
    const { data: previa } = await db.from("whatsapp_conversaciones").select("respondida").eq("id", convId).maybeSingle();
    respondida = Boolean(previa?.respondida) || mensajes.some((m) => m.enviado);
  }
  const { error: e2 } = await db.from("whatsapp_conversaciones").upsert(
    {
      id: convId,
      telefono_norm: norm || null,
      nombre: nombre || null,
      lead_id: leadId,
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
