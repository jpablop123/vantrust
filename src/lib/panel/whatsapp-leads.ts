import "server-only";
import { after } from "next/server";
import { getSupabase } from "@/lib/supabase";
import type { Miembro } from "@/lib/panel/sesion";
import { ErrorWati, enviarTexto, watiConfigurado } from "@/lib/wati";
import { registrarEvento } from "@/lib/panel/eventos";
import { sincronizarUnaConversacion } from "@/lib/panel/whatsapp-sync";

// Bandeja compartida de WhatsApp: todos los asesores ven los chats. El lead de
// cada cliente lo crea la sincronización apenas escribe (whatsapp-sync.ts); el
// asesor lo "toma" y queda a su nombre.

/** Ramo según lo que escribió el cliente. Sin pistas: "otro". */
export function ramoDeTexto(texto: string): string {
  const t = texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  const reglas: [RegExp, string][] = [
    [/cumplimiento|licitaci|contrato|seriedad|anticipo/, "cumplimiento"],
    [/transporte|mercanc|carga\b/, "transporte"],
    [/responsabilidad civil|\brc\b/, "rc"],
    [/empresa|pyme|negocio|local comercial|empleados|arl/, "pyme"],
    [/carro|auto|vehicul|moto|camioneta|placa|todo riesgo/, "vehiculo"],
    [/salud|medic|prepagad|eps|clinica/, "salud"],
    [/hogar|casa|apartamento|vivienda/, "hogar"],
    [/vida|fallec/, "vida"],
    [/viaje/, "viajes"],
    [/exequ|funera/, "exequial"],
    [/mascota|perro|gato/, "mascotas"],
    [/accidente/, "accidentes"],
  ];
  return reglas.find(([re]) => re.test(t))?.[1] ?? "otro";
}

export type ResultadoTomar =
  | { ok: true; referencia: string }
  | { ok: false; error: string; duenoNombre?: string };

/** El asesor toma el lead del chat. Solo si sigue sin asesor (dos asesores a la vez). */
export async function tomarLead(leadId: string, asesorId: string): Promise<ResultadoTomar> {
  const db = getSupabase();
  if (!db) return { ok: false, error: "El panel no está conectado a la base de datos." };
  const { data: lead } = await db
    .from("leads")
    .select("id, referencia, asignado_a, asesor:asesores!leads_asignado_a_fkey(nombre)")
    .eq("id", leadId)
    .maybeSingle();
  const l = lead as unknown as { id: string; referencia: string; asignado_a: string | null; asesor: { nombre: string } | null } | null;
  if (!l) return { ok: false, error: "No se encontró el lead de este chat." };
  if (l.asignado_a === asesorId) return { ok: true, referencia: l.referencia };
  if (l.asignado_a) return { ok: false, error: "Otro asesor ya tomó este cliente.", duenoNombre: l.asesor?.nombre };
  const { data: tomado } = await db
    .from("leads")
    .update({ asignado_a: asesorId, asignado_at: new Date().toISOString() })
    .eq("id", l.id)
    .is("asignado_a", null)
    .select("id")
    .maybeSingle();
  if (!tomado) return { ok: false, error: "Otro asesor lo acaba de tomar." };
  await registrarEvento({ leadId: l.id, asesorId, tipo: "asignado", detalle: { regla: "tomado_whatsapp" } });
  return { ok: true, referencia: l.referencia };
}

export type Resultado = { ok?: string; error?: string };

/**
 * Envía un texto por WATI desde el panel. El chat y su lead salen de la base
 * (los guarda la sincronización): nadie puede mandar a un número cualquiera.
 * Solo el dueño del lead o el admin escriben.
 */
export async function enviarDesdePanel(yo: Miembro, target: string, texto: string): Promise<Resultado> {
  if (!watiConfigurado()) return { error: "WhatsApp (WATI) no está conectado." };
  target = target.trim().slice(0, 120);
  texto = texto.trim();
  if (!target || !texto) return { error: "Escribe un mensaje." };
  if (texto.length > 4000) return { error: "El mensaje es muy largo (máximo 4.000 caracteres)." };

  const db = getSupabase();
  if (!db) return { error: "El panel no está conectado a la base de datos." };
  const { data: conv } = await db
    .from("whatsapp_conversaciones")
    .select("id, lead_id, lead:leads(asignado_a, primer_contacto_at, etapa)")
    .eq("id", target)
    .maybeSingle();
  if (!conv) return { error: "Ese chat no existe." };
  const lead = (conv as unknown as { lead: { asignado_a: string | null; primer_contacto_at: string | null; etapa: string } | null }).lead;
  if (yo.rol !== "admin" && lead?.asignado_a !== yo.id) return { error: "Solo puedes escribirle a clientes asignados a ti." };

  try {
    await enviarTexto(target, texto);
  } catch (e) {
    if (e instanceof ErrorWati) {
      if (e.status === 400)
        return { error: "WhatsApp no dejó enviarlo. Si pasaron más de 24 h desde el último mensaje del cliente, hay que usar una plantilla aprobada." };
      if (e.status === 401 || e.status === 403) return { error: "La clave de WATI no tiene permiso para enviar mensajes." };
      if (e.status === 429) return { error: "WATI está limitando los envíos. Intenta en un minuto." };
    }
    console.error("WATI enviar:", e);
    return { error: "No se pudo enviar. Intenta de nuevo." };
  }
  // Queda registrado que se le contestó (y quién).
  if (conv.lead_id) {
    const ahora = new Date().toISOString();
    await db
      .from("leads")
      .update({ ultimo_contacto_at: ahora, ...(lead && !lead.primer_contacto_at ? { primer_contacto_at: ahora } : {}), ...(lead?.etapa === "nuevo" ? { etapa: "contactado" } : {}) })
      .eq("id", conv.lead_id);
    await registrarEvento({ leadId: conv.lead_id as string, asesorId: yo.id, tipo: "whatsapp", nota: texto.slice(0, 500), detalle: { via: "panel" } });
  }
  after(() => sincronizarUnaConversacion(conv.id as string).catch(() => {}));
  return { ok: "Enviado" };
}

/** El asesor toma un chat de la bandeja compartida: queda como su lead. */
export async function tomarChat(yo: Miembro, target: string): Promise<Resultado> {
  if (!watiConfigurado()) return { error: "WhatsApp (WATI) no está conectado." };
  const db = getSupabase();
  const { data: conv } = db
    ? await db.from("whatsapp_conversaciones").select("lead_id").eq("id", target.trim().slice(0, 120)).maybeSingle()
    : { data: null };
  if (!conv?.lead_id) return { error: "Este chat no tiene un celular válido en WATI; no se puede tomar como lead." };
  const res = await tomarLead(conv.lead_id as string, yo.id);
  if (!res.ok) return { error: res.duenoNombre ? `${res.error} Lo atiende ${res.duenoNombre}.` : res.error };
  return { ok: `Listo: ahora es tu cliente (${res.referencia}).` };
}
