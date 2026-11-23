import "server-only";
import { getSupabase } from "@/lib/supabase";

// Historial del lead (tabla lead_eventos): un solo lugar para escribirlo.
// tipo: asignado, reasignado, contactado, resultado, cotizado, ganado,
// perdido, reabierto, nota, visto, whatsapp, llamada…

export interface Evento {
  leadId: string;
  /** Quién lo hizo (asesor o admin); null si fue el sistema. */
  asesorId?: string | null;
  tipo: string;
  nota?: string | null;
  detalle?: Record<string, unknown>;
}

export async function registrarEvento(e: Evento | Evento[]): Promise<void> {
  const db = getSupabase();
  if (!db) return;
  const lista = Array.isArray(e) ? e : [e];
  if (!lista.length) return;
  const { error } = await db.from("lead_eventos").insert(
    lista.map((x) => ({ lead_id: x.leadId, asesor_id: x.asesorId ?? null, tipo: x.tipo, nota: x.nota ?? null, detalle: x.detalle ?? {} }))
  );
  if (error) console.error("Historial del lead:", error.message);
}
