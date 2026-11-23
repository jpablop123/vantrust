import "server-only";
import { after } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { enviarTelegram } from "@/lib/telegram";
import { sendCapiLead, type CapiLead } from "@/lib/meta-capi";
import { alertarAdmin } from "@/lib/alertas";
import { asignarLead, avisarAsesor } from "@/lib/panel/asignacion";
import {
  sendConfirmationToCustomer,
  sendEmail,
  sendTelegramNotification,
  sendWhatsAppNotification,
  saveToGoogleSheets,
  type Estado,
  type LeadData,
} from "@/lib/avisos/lead-web";

// Cola de avisos ("outbox"). Lo que hay que avisar se guarda en la tabla
// avisos_pendientes ANTES de responder; después se procesa. Si un servicio
// falla, el aviso queda y se reintenta (desde el cron /api/cron/avisos o la
// próxima vez que alguien abre el panel). Entrega "al menos una vez": en un
// caso raro un aviso puede salir dos veces, nunca cero.
//
// Para agregar un aviso nuevo: un tipo en `Tareas` y su función en `MANEJADORES`.

interface Tareas {
  /** Correo al equipo con el lead. */
  lead_correo: { data: LeadData; estado: Estado };
  /** Mensaje al grupo de Telegram con el lead. */
  lead_telegram: { data: LeadData; estado: Estado };
  lead_sheets: { data: LeadData };
  lead_whatsapp_comercial: { data: LeadData };
  /** Correo de "recibimos tu solicitud" al cliente. */
  lead_confirmacion: { data: LeadData };
  meta_capi: { lead: CapiLead };
  /** Reparte el lead (asignar_lead) y encola el aviso al asesor. */
  asignar: Record<string, never>;
  avisar_asesor: { asesorId: string; reasignado?: boolean };
  /** Mensaje libre de Telegram (al grupo o a un chat). */
  telegram: { html: string; chatId?: string };
}

export type TipoAviso = keyof Tareas;
export type Aviso = { [K in TipoAviso]: { tipo: K; leadId?: string | null; datos: Tareas[K] } }[TipoAviso];

/** `avisoId`: id de la fila en la cola (null si se envía sin cola). Sirve de clave anti-duplicados. */
type Manejador<K extends TipoAviso> = (datos: Tareas[K], leadId: string | null, avisoId: string | null) => Promise<unknown>;

const MANEJADORES: { [K in TipoAviso]: Manejador<K> } = {
  lead_correo: (d, _, id) => sendEmail(d.data, d.estado, id ? `aviso-${id}` : undefined),
  lead_telegram: (d) => sendTelegramNotification(d.data, d.estado),
  lead_sheets: (d) => saveToGoogleSheets(d.data),
  lead_whatsapp_comercial: (d) => sendWhatsAppNotification(d.data),
  lead_confirmacion: (d, _, id) => sendConfirmationToCustomer(d.data, id ? `aviso-${id}` : undefined),
  meta_capi: (d) => sendCapiLead(d.lead),
  asignar: async (_, leadId) => {
    if (!leadId) return;
    // asignar_lead es idempotente: si ya tenía asesor, devuelve el mismo.
    const asesorId = await asignarLead(leadId);
    if (!asesorId) return;
    // El aviso al asesor va como tarea aparte: si Telegram falla, se reintenta
    // solo eso y no se vuelve a asignar. Se procesa de una vez.
    const aviso: Aviso = { tipo: "avisar_asesor", leadId, datos: { asesorId } };
    const ids = await encolar([aviso]);
    if (ids) await procesarAvisos({ ids });
    else await ejecutar(aviso);
  },
  avisar_asesor: (d, leadId) => (leadId ? avisarAsesor(leadId, d.asesorId, d.reasignado) : Promise.resolve()),
  telegram: (d) => enviarTelegram(d.html, d.chatId),
};

const MAX_INTENTOS = 6;

function ejecutar(a: { id?: string; tipo: string; lead_id?: string | null; leadId?: string | null; datos: unknown }) {
  const fn = MANEJADORES[a.tipo as TipoAviso] as Manejador<TipoAviso> | undefined;
  if (!fn) return Promise.reject(new Error(`Aviso desconocido: ${a.tipo}`));
  return fn(a.datos as never, a.leadId ?? a.lead_id ?? null, a.id ?? null);
}

/** Guarda los avisos en la cola. Devuelve sus ids, o null si no hay base de datos o falló. */
async function encolar(avisos: Aviso[]): Promise<string[] | null> {
  const db = getSupabase();
  if (!db || !avisos.length) return null;
  const { data, error } = await db
    .from("avisos_pendientes")
    .insert(avisos.map((a) => ({ tipo: a.tipo, lead_id: a.leadId ?? null, datos: a.datos })))
    .select("id");
  if (error) {
    console.error("Cola de avisos:", error.message);
    return null;
  }
  return (data ?? []).map((f) => f.id as string);
}

/** Sin cola (sin base o falló al guardar): se intenta una vez, como antes. */
async function ejecutarDirecto(avisos: Aviso[]) {
  const r = await Promise.allSettled(avisos.map((a) => ejecutar(a)));
  r.forEach((x, i) => {
    if (x.status === "rejected") console.error(`Aviso ${avisos[i].tipo} falló:`, x.reason);
  });
}

/**
 * Deja los avisos en la cola y los procesa después de responder. Hay que
 * llamarla dentro de una petición (ruta, acción o página): usa `after`.
 */
export async function avisar(avisos: Aviso[]): Promise<void> {
  if (!avisos.length) return;
  const ids = await encolar(avisos);
  after(() => (ids ? procesarAvisos({ ids }) : ejecutarDirecto(avisos)).catch((e) => console.error("Avisos:", e)));
}

/**
 * Procesa los avisos listos (o solo `ids`). La función tomar_avisos los reserva
 * y programa el siguiente intento; aquí se marcan hechos o se guarda el error.
 */
export async function procesarAvisos(opts: { ids?: string[]; limite?: number } = {}) {
  const db = getSupabase();
  if (!db) return { hechos: 0, fallidos: 0 };
  const { data, error } = await db.rpc("tomar_avisos", { p_limite: opts.limite ?? 50, p_ids: opts.ids ?? null });
  if (error) throw new Error(`tomar_avisos: ${error.message}`);
  const lote = (data ?? []) as { id: string; tipo: string; lead_id: string | null; datos: unknown; intentos: number }[];

  let hechos = 0;
  let fallidos = 0;
  await Promise.all(
    lote.map(async (a) => {
      try {
        await ejecutar(a);
        // Hecho: se vacían los datos personales que llevaba el aviso.
        await db.from("avisos_pendientes").update({ hecho_at: new Date().toISOString(), datos: {}, ultimo_error: null }).eq("id", a.id);
        hechos++;
      } catch (e) {
        fallidos++;
        const msg = (e instanceof Error ? e.message : String(e)).slice(0, 500);
        await db.from("avisos_pendientes").update({ ultimo_error: msg }).eq("id", a.id);
        if (a.intentos >= MAX_INTENTOS) await alertarAdmin(`Aviso "${a.tipo}" no salió tras ${MAX_INTENTOS} intentos`, msg);
      }
    })
  );

  // Limpieza: los hechos hace más de 30 días ya no sirven, y los que se
  // rindieron (6 intentos) tampoco deben guardar datos personales para siempre.
  if (!opts.ids) {
    const hace30 = new Date(Date.now() - 30 * 864e5).toISOString();
    await db.from("avisos_pendientes").delete().not("hecho_at", "is", null).lt("hecho_at", hace30);
    await db.from("avisos_pendientes").delete().is("hecho_at", null).gte("intentos", MAX_INTENTOS).lt("created_at", hace30);
  }
  return { hechos, fallidos };
}

let ultimaRevision = 0;

/**
 * Revisa la cola sin que nadie tenga que acordarse: la llama el panel al
 * abrirse (después de responder). Como mucho una vez cada 30 s por servidor.
 */
export function reintentarPendientes() {
  if (Date.now() - ultimaRevision < 30_000) return;
  ultimaRevision = Date.now();
  after(() => procesarAvisos({ limite: 20 }).catch((e) => console.error("Reintento de avisos:", e)));
}
