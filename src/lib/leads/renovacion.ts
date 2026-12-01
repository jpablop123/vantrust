import "server-only";
import { getSupabase } from "@/lib/supabase";

// Capa de datos del formulario de renovación (/renovacion). Guarda la
// renovación con su código JP; si vence pronto (urgente) crea además el lead
// con el mismo código. La ruta valida; asignar y avisar van por la cola.

export interface NuevaRenovacion {
  nombre: string;
  telefono: string;
  ramo: string;
  aseguradora: string;
  placa: string;
  /** YYYY-MM-DD */
  fecha: string;
  dias: number;
  urgente: boolean;
  atribucion: Record<string, string | null>;
  eventId: string;
}

/**
 * `error` viene lleno si la renovación (o su lead urgente) no quedó en la base:
 * la ruta igual avisa por Telegram con los datos y alerta al admin, como hace
 * /api/leads, para que nunca se pierda en silencio.
 */
export async function guardarRenovacion(
  r: NuevaRenovacion
): Promise<{ referencia: string; leadUrgenteId: string | null; error: string | null }> {
  const { nombre, telefono, ramo, aseguradora, placa, fecha, dias, urgente, atribucion, eventId } = r;
  const db = getSupabase();
  let referencia = "";
  let leadUrgenteId: string | null = null;
  let falla: string | null = null;
  if (db) {
    const { data: fila, error } = await db.from("renovaciones").insert({
      nombre,
      telefono,
      ramo,
      aseguradora_actual: aseguradora || null,
      placa: placa || null,
      fecha_vencimiento: fecha,
      // Si ya está dentro de la ventana se avisa ahora y el cron no la repite.
      avisado_at: urgente ? new Date().toISOString() : null,
      ...atribucion,
      autorizacion_datos: true,
      autorizacion_at: new Date().toISOString(),
      event_id: eventId || null,
    }).select("referencia").single();
    if (error) {
      console.error("Supabase renovaciones failed:", error.message);
      falla = `renovación: ${error.message}`;
    }
    referencia = (fila?.referencia as string) || "";

    // Urgente: al panel de una vez, asignado por turnos como cualquier lead.
    if (urgente && !error) {
      const detalles: Record<string, string> = { Vence: fecha };
      if (aseguradora) detalles["Aseguradora actual"] = aseguradora;
      const { data: lead, error: e } = await db
        .from("leads")
        .insert({
          estado: "completo",
          nombre,
          telefono,
          tipo_seguro: ramo,
          placa: placa || null,
          mensaje: `Su póliza${aseguradora ? ` con ${aseguradora}` : ""} vence en ${dias} día${dias === 1 ? "" : "s"} y quiere comparar antes de renovar.`,
          detalles,
          fuente: "renovacion_formulario",
          ...atribucion,
          autorizacion_datos: true,
          autorizacion_at: new Date().toISOString(),
          event_id: eventId || null,
          // El mismo código de la renovación: el asesor ve uno solo.
          ...(referencia ? { referencia } : {}),
        })
        .select("id")
        .single();
      if (e || !lead) {
        console.error("Lead de renovación urgente:", e?.message);
        falla = `lead urgente: ${e?.message ?? "sin fila"}`;
      } else leadUrgenteId = lead.id as string;
    }
  }

  return { referencia, leadUrgenteId, error: falla };
}
