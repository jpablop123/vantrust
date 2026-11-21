import "server-only";
import { getSupabase } from "@/lib/supabase";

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
