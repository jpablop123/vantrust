import "server-only";
import { enviarTelegram } from "@/lib/telegram";

// Aviso al admin cuando algo del sistema falla (sincronización de WhatsApp,
// procesos automáticos, guardar un lead). Sin esto, el error solo queda en
// los registros del servidor y nadie se entera.
// Como mucho un aviso por tipo de falla cada 30 min (por instancia del servidor).

const ultimos = new Map<string, number>();
const CADA_MS = 30 * 60_000;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function alertarAdmin(clave: string, detalle: unknown): Promise<void> {
  const ahora = Date.now();
  if (ahora - (ultimos.get(clave) ?? 0) < CADA_MS) return;
  ultimos.set(clave, ahora);
  const texto = detalle instanceof Error ? detalle.message : String(detalle);
  console.error(`[alerta] ${clave}:`, detalle);
  await enviarTelegram(
    [`⚠️ <b>Falla en el sistema</b> · ${esc(clave)}`, "", esc(texto.slice(0, 500)), "", "Revisa los registros en Vercel. Si se repite, avísale al desarrollador."].join("\n")
  ).catch(() => {});
}
