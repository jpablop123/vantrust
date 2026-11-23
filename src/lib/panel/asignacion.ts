import "server-only";
import { getSupabase } from "@/lib/supabase";
import { enviarTelegram } from "@/lib/telegram";
import { etiquetaRamo } from "@/lib/panel/etiquetas";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Reparte el lead (función asignar_lead en la BD: mismo cliente → mismo
 * asesor; si no, el que menos lleva hoy). Devuelve el asesor, o null si no hay
 * nadie activo o no hay BD. Es idempotente: si ya tenía asesor, lo devuelve.
 */
export async function asignarLead(leadId: string): Promise<string | null> {
  const db = getSupabase();
  if (!db) return null;
  const { data: asesorId, error } = await db.rpc("asignar_lead", { p_lead: leadId });
  if (error) throw new Error(`asignar_lead: ${error.message}`);
  return (asesorId as string | null) ?? null;
}

/**
 * Asigna y avisa en el mismo paso, sin cola. Lo usan los procesos automáticos
 * (crons), que ya corren fuera de una petición del cliente.
 */
export async function asignarYAvisar(leadId: string) {
  const asesorId = await asignarLead(leadId);
  if (asesorId) await avisarAsesor(leadId, asesorId);
}

/** Telegram privado al asesor: "te asignaron un lead". Si no tiene chat, nada. */
export async function avisarAsesor(leadId: string, asesorId: string, reasignado = false) {
  const db = getSupabase();
  if (!db) return;
  const [{ data: asesor }, { data: lead }] = await Promise.all([
    db.from("asesores").select("nombre, telegram_chat_id").eq("id", asesorId).maybeSingle(),
    db.from("leads").select("nombre, tipo_seguro, telefono, fuente, referencia").eq("id", leadId).maybeSingle(),
  ]);
  if (!asesor?.telegram_chat_id || !lead) return;

  const base = process.env.SITE_URL || "";
  await enviarTelegram(
    [
      reasignado ? `🔁 <b>Te pasaron un lead</b>` : `🔔 <b>Te asignaron un lead</b>`,
      lead.referencia ? `🔖 Ref. <b>${esc(lead.referencia)}</b> · llegó por la página web` : "",
      ``,
      `<b>${esc(lead.nombre)}</b> · ${esc(etiquetaRamo(lead.tipo_seguro))}`,
      `📱 ${esc(lead.telefono)}`,
      lead.fuente ? `🔗 ${esc(lead.fuente)}` : "",
      base ? `\n👉 <a href="${base}/panel?lead=${leadId}">Abrir este lead en el panel</a>` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    asesor.telegram_chat_id
  );
}
