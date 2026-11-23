import "server-only";
import { getSupabase } from "@/lib/supabase";

// Límite de envíos para los formularios públicos (por IP, por celular…).
// El conteo vive en Postgres (consumir_limite), así vale para todas las copias
// del servidor que corre Vercel. Si no hay base o la llamada falla, se cuenta
// en la memoria de esta copia: nunca se bloquea un lead real porque la base
// esté caída (falla abierto). No reemplaza una regla del firewall (Vercel WAF),
// que es la protección de fondo en producción.

const registros = new Map<string, number[]>();

/** Respaldo en memoria (por copia del servidor). */
function dentroDelLimiteLocal(clave: string, max: number, ventanaMs: number): boolean {
  const ahora = Date.now();
  const previos = (registros.get(clave) ?? []).filter((t) => ahora - t < ventanaMs);
  if (previos.length >= max) {
    registros.set(clave, previos);
    return false;
  }
  previos.push(ahora);
  registros.set(clave, previos);
  // Limpieza ocasional para que el mapa no crezca sin fin.
  if (registros.size > 5000) {
    for (const [k, ts] of registros) if (!ts.some((t) => ahora - t < ventanaMs)) registros.delete(k);
  }
  return true;
}

/** true si la clave (p. ej. "leads:IP" o "tel:3001234567") todavía puede pasar. Registra el intento. */
export async function dentroDelLimite(clave: string, max: number, ventanaMs: number): Promise<boolean> {
  const db = getSupabase();
  if (db) {
    try {
      const { data, error } = await db.rpc("consumir_limite", {
        p_clave: clave,
        p_max: max,
        p_ventana_seg: Math.max(1, Math.round(ventanaMs / 1000)),
      }).abortSignal(AbortSignal.timeout(3_000)); // Base lenta = como caída: no frena el formulario.
      if (!error && typeof data === "boolean") return data;
      console.error("consumir_limite:", error?.message ?? data);
    } catch (e) {
      console.error("consumir_limite:", e);
    }
  }
  return dentroDelLimiteLocal(clave, max, ventanaMs);
}

/** IP del visitante según los encabezados del proxy (Vercel la pone en x-forwarded-for). */
export function ipDe(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "desconocida";
}

export const EMAIL_VALIDO = /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i;
