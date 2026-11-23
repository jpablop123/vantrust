import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Valida `Authorization: Bearer <CRON_SECRET>` de los crons (Vercel y pg_cron).
 * Comparación de tiempo constante, como el webhook de WATI, para no filtrar la
 * clave por lo que tarda la respuesta. Sin CRON_SECRET configurado, nadie pasa.
 */
export function cronAutorizado(req: Request): boolean {
  const secreto = process.env.CRON_SECRET;
  const enviado = req.headers.get("authorization");
  if (!secreto || !enviado) return false;
  const a = Buffer.from(enviado);
  const b = Buffer.from(`Bearer ${secreto}`);
  // timingSafeEqual exige el mismo largo en bytes (lanza si no).
  return a.length === b.length && timingSafeEqual(a, b);
}
