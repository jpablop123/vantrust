import "server-only";
import { getSupabase } from "@/lib/supabase";
import type { Miembro } from "@/lib/panel/sesion";
import { RAMOS_CANONICOS } from "@/lib/panel/etiquetas";
import { INSURERS } from "@/lib/site";

// % de comisión de Vantrust por aseguradora, y opcionalmente por ramo dentro
// de esa aseguradora. Los llena el admin con sus contratos reales: aquí no hay
// valores por defecto, porque un % inventado daría una cifra falsa.

export interface Tasa {
  id: string;
  aseguradora: string;
  ramo: string | null;
  porcentaje: number;
}

export async function tasas(): Promise<Tasa[]> {
  const db = getSupabase();
  if (!db) return [];
  const { data, error } = await db.from("comisiones").select("id, aseguradora, ramo, porcentaje").order("aseguradora");
  if (error) throw new Error(`comisiones: ${error.message}`);
  return (data ?? []).map((t) => ({ ...t, porcentaje: Number(t.porcentaje) })) as Tasa[];
}

/** El % que aplica: el del ramo si existe, si no el general de la aseguradora. */
export function tasaPara(lista: Tasa[], aseguradora: string | null, ramo: string | null): number | null {
  if (!aseguradora) return null;
  const a = aseguradora.trim().toLowerCase();
  const de = lista.filter((t) => t.aseguradora.trim().toLowerCase() === a);
  return (de.find((t) => t.ramo === ramo) ?? de.find((t) => !t.ramo))?.porcentaje ?? null;
}

/** Comisión estimada de una venta, o null si falta el %. */
export function comisionDe(lista: Tasa[], prima: number | null, aseguradora: string | null, ramo: string | null): number | null {
  const pct = tasaPara(lista, aseguradora, ramo);
  if (pct === null || !prima) return null;
  return Math.round((prima * pct) / 100);
}

/**
 * Guarda el % de una aseguradora (ramo vacío = general). % vacío = se borra.
 * Solo admin, verificado aquí y no en la interfaz.
 */
export async function guardarPorcentaje(
  yo: Miembro,
  form: { aseguradora: string; ramo: string; porcentaje: string }
): Promise<{ ok?: string; error?: string }> {
  if (yo.rol !== "admin") return { error: "Solo el administrador puede hacer esto." };
  const db = getSupabase();
  if (!db) return { error: "El panel no está conectado a la base de datos." };

  const aseguradora = form.aseguradora;
  if (!(INSURERS as readonly string[]).includes(aseguradora)) return { error: "Aseguradora no válida." };
  const ramoTxt = form.ramo;
  if (ramoTxt && !(RAMOS_CANONICOS as readonly string[]).includes(ramoTxt)) return { error: "Ramo no válido." };
  const ramo = ramoTxt || null;

  // Borrar la fila que corresponde (general o del ramo).
  const borrar = () => {
    const q = db.from("comisiones").delete().eq("aseguradora", aseguradora);
    return ramo ? q.eq("ramo", ramo) : q.is("ramo", null);
  };

  const txt = form.porcentaje.trim().replace(",", ".").replace("%", "");
  if (!txt) {
    const { error } = await borrar();
    if (error) return { error: "No se pudo borrar." };
    return { ok: "Borrado." };
  }
  const porcentaje = Number(txt);
  if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) {
    return { error: "Escribe un porcentaje entre 0 y 100." };
  }

  // Reemplaza: el índice único usa coalesce(ramo, ''), que upsert no sabe usar.
  const { error: errBorrar } = await borrar();
  if (errBorrar) return { error: "No se pudo guardar." };
  const { error } = await db.from("comisiones").insert({ aseguradora, ramo, porcentaje: Math.round(porcentaje * 100) / 100 });
  if (error) return { error: "No se pudo guardar." };
  return { ok: "Guardado." };
}
