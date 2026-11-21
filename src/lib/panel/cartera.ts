import "server-only";
import { getSupabase } from "@/lib/supabase";
import { asignarYAvisar } from "@/lib/panel/asignacion";
import { etiquetaRamo } from "@/lib/panel/etiquetas";
import { DIAS_AVISO, hoyBogota } from "@/lib/renovaciones";

// Cartera: lo que se vende una vez se vuelve a trabajar.
//  - Renovación: 30 días antes de que venza una póliza, el cliente vuelve al
//    panel como lead (al mismo asesor si sigue activo y le sirve el ramo).
//  - Venta cruzada: 30 días después de una venta, un lead para ofrecerle otro
//    seguro al mismo cliente.
// Lo corre el cron diario de renovaciones.

/** Qué ofrecerle a quien ya compró este ramo. Sin sugerencia: no se crea lead. */
export const VENTA_CRUZADA: Record<string, string> = {
  vehiculo: "hogar",
  hogar: "vida",
  salud: "vida",
  vida: "salud",
  exequial: "vida",
  accidentes: "vida",
  viajes: "salud",
  mascotas: "hogar",
  pyme: "rc",
  cumplimiento: "rc",
  rc: "pyme",
  transporte: "rc",
  todo_riesgo: "rc",
};

export const DIAS_VENTA_CRUZADA = 30;
/** No se ofrecen ventas cruzadas de cierres muy viejos (p. ej. al activar esto). */
const VENTANA_CRUZADA_DIAS = 30;

const sumarDias = (fecha: string, dias: number) =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

export interface ResultadoCartera {
  renovaciones: { id: string; nombre: string; telefono: string; ramo: string; aseguradora: string | null; placa: string | null; vence: string }[];
  cruzadas: number;
}

export async function procesarCartera(): Promise<ResultadoCartera> {
  const r: ResultadoCartera = { renovaciones: [], cruzadas: 0 };
  const db = getSupabase();
  if (!db) return r;
  const hoy = hoyBogota();

  // ── Renovaciones que vencen en los próximos 30 días ──
  const { data: filas, error } = await db
    .from("renovaciones")
    .select("id, origen, lead_id, nombre, telefono, ramo, aseguradora_actual, placa, fecha_vencimiento, autorizacion_datos, autorizacion_at, referencia")
    .is("avisado_at", null)
    .gte("fecha_vencimiento", hoy)
    .lte("fecha_vencimiento", sumarDias(hoy, DIAS_AVISO))
    .order("fecha_vencimiento", { ascending: true })
    .limit(200);
  if (error) throw new Error(`renovaciones: ${error.message}`);

  for (const f of filas ?? []) {
    const detalles: Record<string, string> = { Vence: f.fecha_vencimiento };
    if (f.aseguradora_actual) detalles["Aseguradora actual"] = f.aseguradora_actual;
    const { data: nuevo, error: e } = await db
      .from("leads")
      .insert({
        estado: "completo",
        nombre: f.nombre,
        telefono: f.telefono,
        tipo_seguro: f.ramo,
        placa: f.placa,
        mensaje:
          f.origen === "venta"
            ? `Renovación de la póliza que le vendimos${f.aseguradora_actual ? ` con ${f.aseguradora_actual}` : ""}.`
            : `Su póliza actual${f.aseguradora_actual ? ` con ${f.aseguradora_actual}` : ""} vence pronto y quiere comparar.`,
        detalles,
        fuente: f.origen === "venta" ? "renovacion_cartera" : "renovacion_formulario",
        origen_lead_id: f.lead_id,
        // Mismo código JP que la renovación: el asesor ve un solo número.
        ...(f.referencia ? { referencia: f.referencia } : {}),
        autorizacion_datos: f.autorizacion_datos,
        // La autorización es la que dio el cliente, no la fecha de hoy.
        autorizacion_at: f.autorizacion_at,
      })
      .select("id")
      .single();
    if (e || !nuevo) {
      console.error("Lead de renovación:", e?.message);
      continue; // sin marcar: mañana se reintenta
    }
    await db
      .from("renovaciones")
      .update({ avisado_at: new Date().toISOString(), lead_renovacion_id: nuevo.id })
      .eq("id", f.id);
    await asignarYAvisar(nuevo.id).catch((err) => console.error("Asignar renovación:", err));
    r.renovaciones.push({
      id: f.id,
      nombre: f.nombre,
      telefono: f.telefono,
      ramo: f.ramo,
      aseguradora: f.aseguradora_actual,
      placa: f.placa,
      vence: f.fecha_vencimiento,
    });
  }

  // ── Ventas cruzadas: ganados hace 30 días ──
  const hasta = new Date(Date.now() - DIAS_VENTA_CRUZADA * 86_400_000);
  const desde = new Date(hasta.getTime() - VENTANA_CRUZADA_DIAS * 86_400_000);
  const { data: ganados, error: eg } = await db
    .from("leads")
    .select("id, nombre, telefono, tipo_seguro, aseguradora_cierre, autorizacion_datos, autorizacion_at, cerrado_at")
    .eq("etapa", "ganado")
    .is("cruzada_at", null)
    .lte("cerrado_at", hasta.toISOString())
    .gte("cerrado_at", desde.toISOString())
    .limit(200);
  if (eg) throw new Error(`ventas cruzadas: ${eg.message}`);

  for (const g of ganados ?? []) {
    const ofrecer = VENTA_CRUZADA[g.tipo_seguro];
    // Se marca primero: aunque falle lo demás, nunca se le ofrece dos veces.
    const { data: marcado } = await db
      .from("leads")
      .update({ cruzada_at: new Date().toISOString() })
      .eq("id", g.id)
      .is("cruzada_at", null)
      .select("id");
    if (!marcado?.length || !ofrecer || !g.autorizacion_datos) continue;

    const compro = etiquetaRamo(g.tipo_seguro).toLowerCase();
    const { data: nuevo, error: e } = await db
      .from("leads")
      .insert({
        estado: "completo",
        nombre: g.nombre,
        telefono: g.telefono,
        tipo_seguro: ofrecer,
        mensaje: `Ya es cliente: compró seguro de ${compro}${g.aseguradora_cierre ? ` con ${g.aseguradora_cierre}` : ""}. Ofrécele ${etiquetaRamo(ofrecer).toLowerCase()}.`,
        detalles: { "Ya compró": etiquetaRamo(g.tipo_seguro) },
        fuente: "venta_cruzada",
        origen_lead_id: g.id,
        autorizacion_datos: true,
        autorizacion_at: g.autorizacion_at,
      })
      .select("id")
      .single();
    if (e || !nuevo) {
      console.error("Lead de venta cruzada:", e?.message);
      continue;
    }
    await asignarYAvisar(nuevo.id).catch((err) => console.error("Asignar venta cruzada:", err));
    r.cruzadas++;
  }

  return r;
}
