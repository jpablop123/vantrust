import "server-only";
import { getSupabase } from "@/lib/supabase";
import { DIAS_AVISO, diasHasta } from "@/lib/renovaciones";
import { todas } from "@/lib/panel/paginar";

// Renovaciones registradas en /renovacion, para la vista del admin. Cada una
// entra al panel como lead 30 días antes de vencer (o de una vez si ya está
// dentro de esa ventana).

export interface RenovacionPanel {
  id: string;
  referencia: string;
  created_at: string;
  nombre: string;
  telefono: string;
  ramo: string;
  aseguradora_actual: string | null;
  placa: string | null;
  fecha_vencimiento: string;
  /** Cuándo entró al panel como lead (null = todavía no). */
  avisado_at: string | null;
  utm_source: string | null;
  utm_campaign: string | null;
  /** Días que faltan para el vencimiento (negativo si ya venció). */
  dias: number;
  estado: "en_panel" | "programada" | "vencida";
}

export async function renovacionesPanel(): Promise<RenovacionPanel[]> {
  const db = getSupabase();
  if (!db) return [];
  const data = await todas<Record<string, unknown>>("renovacionesPanel", (a, b) =>
    db
      .from("renovaciones")
      .select("id, referencia, created_at, nombre, telefono, ramo, aseguradora_actual, placa, fecha_vencimiento, avisado_at, utm_source, utm_campaign")
      .order("fecha_vencimiento", { ascending: true })
      .order("id")
      .range(a, b)
  );
  return data.map((r) => {
    const dias = diasHasta(r.fecha_vencimiento as string);
    const estado: RenovacionPanel["estado"] = r.avisado_at ? "en_panel" : dias < 0 ? "vencida" : "programada";
    return { ...(r as Omit<RenovacionPanel, "dias" | "estado">), dias, estado };
  });
}

/** Fecha (AAAA-MM-DD) en que la renovación entra al panel. */
export function entraAlPanel(vence: string): string {
  return new Date(Date.parse(`${vence}T00:00:00Z`) - DIAS_AVISO * 864e5).toISOString().slice(0, 10);
}
