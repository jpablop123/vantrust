import "server-only";
import { getSupabase } from "@/lib/supabase";
import { enviarTelegram } from "@/lib/telegram";

// Aviso al admin cuando algo del sistema falla (sincronización de WhatsApp,
// procesos automáticos, guardar un lead). Sin esto, el error solo queda en
// los registros del servidor y nadie se entera.
// Como mucho un aviso por tipo de falla cada 30 min, entre todas las copias del
// servidor: el freno es un candado con vencimiento en Postgres (tomar_bloqueo).
// Si la base no responde, cada copia frena con su propia memoria.

const ultimos = new Map<string, number>();
const CADA_MS = 30 * 60_000;

/** true si esta falla puede avisarse ahora (nadie la avisó en los últimos 30 min). */
async function tocaAvisar(clave: string, cadaMs = CADA_MS): Promise<boolean> {
  const ahora = Date.now();
  // Primero la memoria: evita ir a la base por cada repetición en esta copia.
  if (ahora - (ultimos.get(clave) ?? 0) < cadaMs) return false;
  ultimos.set(clave, ahora);
  const db = getSupabase();
  if (!db) return true;
  try {
    const { data, error } = await db
      .rpc("tomar_bloqueo", { p_nombre: `alerta:${clave}`.slice(0, 300), p_segundos: Math.round(cadaMs / 1000) })
      .abortSignal(AbortSignal.timeout(3_000));
    if (!error && typeof data === "boolean") return data;
  } catch {
    // Base caída: vale el freno en memoria de arriba.
  }
  return true;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** `cadaMs`: cada cuánto se puede repetir este aviso (30 min por defecto). */
export async function alertarAdmin(clave: string, detalle: unknown, cadaMs = CADA_MS): Promise<void> {
  if (!(await tocaAvisar(clave, cadaMs))) {
    console.error(`[alerta, ya avisada] ${clave}:`, detalle);
    return;
  }
  const texto = detalle instanceof Error ? detalle.message : String(detalle);
  console.error(`[alerta] ${clave}:`, detalle);
  await enviarTelegram(
    [`⚠️ <b>Falla en el sistema</b> · ${esc(clave)}`, "", esc(texto.slice(0, 500)), "", "Revisa los registros en Vercel. Si se repite, avísale al desarrollador."].join("\n")
  ).catch(() => {});
}
