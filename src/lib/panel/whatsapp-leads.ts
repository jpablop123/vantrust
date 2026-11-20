import "server-only";
import { getSupabase } from "@/lib/supabase";
import { mensajesDe, telefonoNorm, type ChatWati } from "@/lib/wati";

// Bandeja compartida de WhatsApp: todos los asesores ven los chats y "toman"
// el cliente. Al tomarlo se crea su lead (con código JP) a nombre del asesor,
// o se le asigna el lead que ya existía sin dueño.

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

/**
 * El asesor toma el chat. Si el cliente ya tiene un lead sin dueño, se le
 * asigna; si no tiene lead, se crea. Si ya lo tomó otro, no se cambia.
 */
export async function tomarChat(chat: ChatWati, asesorId: string): Promise<ResultadoTomar> {
  const db = getSupabase();
  if (!db) return { ok: false, error: "El panel no está conectado a la base de datos." };
  const norm = telefonoNorm(chat.telefono);
  if (norm.length !== 10) return { ok: false, error: "Este contacto de WATI no tiene un celular válido; no se puede crear el lead." };

  const { data: previos, error } = await db
    .from("leads")
    .select("id, referencia, asignado_a, asesor:asesores!leads_asignado_a_fkey(nombre)")
    .eq("telefono_norm", norm)
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) return { ok: false, error: "No se pudo revisar el cliente. Intenta de nuevo." };

  const ahora = new Date().toISOString();
  const previo = previos?.[0] as unknown as { id: string; referencia: string; asignado_a: string | null; asesor: { nombre: string } | null } | undefined;

  if (previo?.asignado_a) {
    if (previo.asignado_a === asesorId) return { ok: true, referencia: previo.referencia };
    return { ok: false, error: "Otro asesor ya tomó este cliente.", duenoNombre: previo.asesor?.nombre };
  }

  if (previo) {
    // Lead sin dueño: se asigna solo si sigue sin dueño (dos asesores a la vez).
    const { data: tomado } = await db
      .from("leads")
      .update({ asignado_a: asesorId, asignado_at: ahora })
      .eq("id", previo.id)
      .is("asignado_a", null)
      .select("id")
      .maybeSingle();
    if (!tomado) return { ok: false, error: "Otro asesor lo acaba de tomar." };
    await db.from("lead_eventos").insert({ lead_id: previo.id, asesor_id: asesorId, tipo: "asignado", detalle: { regla: "tomado_whatsapp" } });
    return { ok: true, referencia: previo.referencia };
  }

  // Cliente nuevo: el primer mensaje da contexto al asesor y sugiere el ramo.
  const mensajes = await mensajesDe(chat.target).catch(() => []);
  const primero = mensajes.find((m) => !m.enviado && m.texto)?.texto ?? "";
  const { data: lead, error: e } = await db
    .from("leads")
    .insert({
      estado: "completo",
      nombre: chat.nombre.slice(0, 120) || "Cliente de WhatsApp",
      telefono: norm,
      tipo_seguro: ramoDeTexto(primero),
      mensaje: primero ? `WhatsApp: ${primero.slice(0, 900)}` : "Escribió por WhatsApp.",
      fuente: "whatsapp_entrante",
      detalles: { Canal: "WhatsApp (WATI)" },
      // Escribió él por WhatsApp: la autorización de datos (Ley 1581) se pide
      // en la conversación; no se marca como dada.
      autorizacion_datos: false,
      asignado_a: asesorId,
      asignado_at: ahora,
    })
    .select("id, referencia")
    .single();
  if (e || !lead) return { ok: false, error: "No se pudo crear el lead. Intenta de nuevo." };
  await db.from("lead_eventos").insert({ lead_id: lead.id, asesor_id: asesorId, tipo: "asignado", detalle: { regla: "tomado_whatsapp" } });
  return { ok: true, referencia: lead.referencia as string };
}
