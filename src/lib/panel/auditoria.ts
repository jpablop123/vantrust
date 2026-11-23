import "server-only";
import { getSupabase } from "@/lib/supabase";
import type { Miembro } from "@/lib/panel/sesion";

// Registro de cambios del admin (tabla auditoria_admin): quién cambió qué,
// sobre qué, y cómo estaba antes y después. Es un registro aparte: si falla,
// la acción del admin igual sigue (solo se deja en el log).
// Nunca se guardan contraseñas, solo que se generó una.

export type AccionAuditoria =
  | "comision_guardar"
  | "comision_borrar"
  | "miembro_crear"
  | "miembro_actualizar"
  | "miembro_alternar"
  | "miembro_clave_temporal";

export interface Auditoria {
  accion: AccionAuditoria;
  objetoTipo: "comision" | "miembro";
  /** id del miembro, o "Aseguradora/ramo" para comisiones. */
  objetoId?: string | null;
  antes?: Record<string, unknown> | null;
  despues?: Record<string, unknown> | null;
}

export async function registrarAuditoria(yo: Miembro, a: Auditoria): Promise<void> {
  try {
    const db = getSupabase();
    if (!db) return;
    const { error } = await db.from("auditoria_admin").insert({
      admin_id: yo.id,
      admin_email: yo.email,
      accion: a.accion,
      objeto_tipo: a.objetoTipo,
      objeto_id: a.objetoId ?? null,
      antes: a.antes ?? null,
      despues: a.despues ?? null,
    });
    if (error) console.error("Auditoría del admin:", error.message);
  } catch (e) {
    console.error("Auditoría del admin:", e instanceof Error ? e.message : e);
  }
}
