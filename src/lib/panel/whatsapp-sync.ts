import "server-only";
import { getSupabase } from "@/lib/supabase";
import { enviarTelegram } from "@/lib/telegram";
import { etiquetaRamo } from "@/lib/panel/etiquetas";
import { ramoDeTexto } from "@/lib/panel/whatsapp-leads";
import { mensajesDe, telefonoDeContacto, telefonoNorm, todasLasConversaciones, watiConfigurado } from "@/lib/wati";

// Sincronización de WhatsApp (WATI) con la base de datos. Para que nada de lo
// que entra al número de la empresa se pierda:
//  1. Guarda una copia de cada mensaje (tabla whatsapp_mensajes).
//  2. Crea el lead (con código JP) de cada cliente nuevo que escribe. Queda sin
//     asesor hasta que alguien lo toma en la pestaña WhatsApp; se avisa al equipo.
//  3. Marca el lead como contactado cuando la empresa le responde, desde el
//     panel o desde WATI.
// La corren: el cron de cada minuto, el webhook de WATI y el panel al abrirse.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

let corriendo: Promise<ResumenSync> | null = null;
let ultima = 0;

export interface ResumenSync {
  conversaciones: number;
  revisadas: number;
  mensajesNuevos: number;
  leadsCreados: number;
  contactados: number;
}

/** Corre la sincronización. Si ya hay una en curso, espera esa; como mucho una cada `cadaMs`. */
export function sincronizarWhatsApp(cadaMs = 8_000): Promise<ResumenSync> {
  const vacio: ResumenSync = { conversaciones: 0, revisadas: 0, mensajesNuevos: 0, leadsCreados: 0, contactados: 0 };
  if (!watiConfigurado() || !getSupabase()) return Promise.resolve(vacio);
  if (corriendo) return corriendo;
  if (Date.now() - ultima < cadaMs) return Promise.resolve(vacio);
  ultima = Date.now();
  corriendo = correr().finally(() => {
    corriendo = null;
  });
  return corriendo;
}

async function correr(): Promise<ResumenSync> {
  const db = getSupabase()!;
  const r: ResumenSync = { conversaciones: 0, revisadas: 0, mensajesNuevos: 0, leadsCreados: 0, contactados: 0 };
  const conversaciones = await todasLasConversaciones();
  r.conversaciones = conversaciones.length;
  if (!conversaciones.length) return r;

  // Solo se piden los mensajes de las conversaciones que cambiaron en WATI.
  const { data: resumenes } = await db
    .from("whatsapp_conversaciones")
    .select("id, ultimo_at")
    .in("id", conversaciones.map((c) => c.id));
  const ultimoGuardado = new Map((resumenes ?? []).map((g) => [g.id as string, Date.parse(g.ultimo_at as string)]));

  for (const conv of conversaciones) {
    const guardado = ultimoGuardado.get(conv.id);
    if (guardado && conv.actualizado && Date.parse(conv.actualizado) <= guardado + 1000) continue;
    r.revisadas++;
    try {
      await sincronizarConversacion(conv.id, conv.contactoId, conv.nombre, r);
    } catch (e) {
      console.error("WhatsApp sync conversación", conv.id, e);
    }
  }
  return r;
}

async function sincronizarConversacion(convId: string, contactoId: string | null, nombre: string, r: ResumenSync) {
  const db = getSupabase()!;
  const mensajes = await mensajesDe(convId);
  if (!mensajes.length) return;
  const telefono = contactoId ? await telefonoDeContacto(contactoId) : "";
  const norm = telefonoNorm(telefono);

  // Lead del cliente: el más reciente con ese teléfono; si no hay, se crea.
  let leadId: string | null = null;
  if (norm.length === 10) {
    const { data: lead } = await db
      .from("leads")
      .select("id, primer_contacto_at, etapa, referencia")
      .eq("telefono_norm", norm)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const primeroDelCliente = mensajes.find((m) => !m.enviado && m.texto);
    if (lead) {
      leadId = lead.id as string;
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
    } else if (primeroDelCliente) {
      const ramo = ramoDeTexto(primeroDelCliente.texto);
      const { data: nuevo, error } = await db
        .from("leads")
        .insert({
          estado: "completo",
          nombre: (nombre || "Cliente de WhatsApp").slice(0, 120),
          telefono: norm,
          tipo_seguro: ramo,
          mensaje: `WhatsApp: ${primeroDelCliente.texto.slice(0, 900)}`,
          fuente: "whatsapp_entrante",
          detalles: { Canal: "WhatsApp (WATI)" },
          // Escribió él por WhatsApp: la autorización (Ley 1581) se pide en la conversación.
          autorizacion_datos: false,
          created_at: primeroDelCliente.fecha,
        })
        .select("id, referencia")
        .single();
      if (error || !nuevo) throw new Error(`crear lead: ${error?.message}`);
      leadId = nuevo.id as string;
      r.leadsCreados++;
      // Al grupo del equipo: queda "por contactar" hasta que alguien lo tome.
      const base = process.env.SITE_URL || "";
      await enviarTelegram(
        [
          `💬 <b>Nuevo WhatsApp</b> · ${esc(nuevo.referencia as string)} · sin asesor`,
          ``,
          `<b>${esc(nombre || "Cliente")}</b> · ${esc(etiquetaRamo(ramo))}`,
          `“${esc(primeroDelCliente.texto.slice(0, 200))}”`,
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
  const respondida = Boolean(primeroCliente && mensajes.some((m) => m.enviado && Date.parse(m.fecha) >= Date.parse(primeroCliente.fecha)));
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
      actualizado_wati: new Date().toISOString(),
      sincronizado_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );
  if (e2) throw new Error(`guardar conversación: ${e2.message}`);
}
