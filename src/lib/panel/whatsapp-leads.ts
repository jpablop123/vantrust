import "server-only";
import { getSupabase } from "@/lib/supabase";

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
  await db.from("lead_eventos").insert({ lead_id: l.id, asesor_id: asesorId, tipo: "asignado", detalle: { regla: "tomado_whatsapp" } });
  return { ok: true, referencia: l.referencia };
}
