import "server-only";
import { getSupabase } from "@/lib/supabase";
import type { Estado, LeadData } from "@/lib/avisos/lead-web";

// Capa de datos de los leads que llegan por la web (paso 1 y paso 2 del
// formulario). La ruta /api/leads solo valida y llama aquí.

/** Columnas del lead tal como van a la tabla public.leads. */
function toRow(data: LeadData, estado: Estado) {
  // Los datos del carro van dentro de detalles para no abrir una columna por
  // cada campo de cada ramo.
  const detalles = { ...data.detalles };
  if (data.marca_carro) detalles["Marca"] = data.marca_carro;
  if (data.modelo_carro) detalles["Modelo"] = data.modelo_carro;
  if (data.anno_carro) detalles["Año"] = data.anno_carro;
  if (data.uso_diario) detalles["Uso diario"] = data.uso_diario;
  const at = data.atribucion || {};
  return {
    estado,
    nombre: data.nombre,
    telefono: data.telefono,
    email: data.email || null,
    ciudad: data.ciudad || null,
    tipo_seguro: data.tipoSeguro,
    placa: data.placa || null,
    horario: data.horario || null,
    mensaje: data.mensaje || null,
    detalles,
    fuente: data.fuente || null,
    utm_source: at.utm_source || null,
    utm_medium: at.utm_medium || null,
    utm_campaign: at.utm_campaign || null,
    utm_content: at.utm_content || null,
    utm_term: at.utm_term || null,
    gclid: at.gclid || null,
    fbclid: at.fbclid || null,
    landing_page: at.landing_page || null,
    referrer: at.referrer || null,
  };
}

/** Guarda el lead y devuelve su código de referencia (JP1001…), o "" sin BD. */
export async function insertLead(id: string, data: LeadData, estado: Estado): Promise<string> {
  const db = getSupabase();
  if (!db) return "";
  const { data: fila, error } = await db
    .from("leads")
    .insert({
      id,
      ...toRow(data, estado),
      autorizacion_datos: data.autorizacion === true,
      autorizacion_at: data.autorizacion ? new Date().toISOString() : null,
      event_id: data.event_id || null,
    })
    .select("referencia")
    .single();
  if (error) throw new Error(`Supabase insert: ${error.message}`);
  return (fila?.referencia as string) || "";
}

/**
 * Pasa el lead a "completo". Devuelve false si no existe o ya estaba completo,
 * para que el PATCH no sirva para llenar Telegram de mensajes con ids al azar.
 * Sin BD no hay cómo verificarlo y se acepta (devuelve true).
 */
export async function completeLead(id: string, data: LeadData): Promise<{ existe: boolean; referencia: string }> {
  const db = getSupabase();
  if (!db) return { existe: true, referencia: "" };
  const row = toRow(data, "completo");
  // La atribución y el consentimiento quedan como se guardaron en el paso 1:
  // solo se actualiza lo que el paso 2 puede cambiar.
  const cambios = {
    estado: row.estado,
    nombre: row.nombre,
    email: row.email,
    ciudad: row.ciudad,
    tipo_seguro: row.tipo_seguro,
    placa: row.placa,
    horario: row.horario,
    mensaje: row.mensaje,
    detalles: row.detalles,
  };
  const { data: filas, error } = await db
    .from("leads")
    .update(cambios)
    .eq("id", id)
    .eq("estado", "parcial")
    .select("id, referencia");
  if (error) throw new Error(`Supabase update: ${error.message}`);
  return { existe: (filas?.length ?? 0) > 0, referencia: (filas?.[0]?.referencia as string) || "" };
}
