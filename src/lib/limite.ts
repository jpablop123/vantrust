// Límite de envíos por IP para los formularios públicos. Vive en la memoria
// de cada instancia del servidor: frena a un bot que dispara muchos envíos
// seguidos, pero no reemplaza una regla del firewall (Vercel WAF), que es
// la protección de fondo en producción.

const registros = new Map<string, number[]>();

/** true si la clave (p. ej. "leads:IP") todavía puede enviar. Registra el intento. */
export function dentroDelLimite(clave: string, max: number, ventanaMs: number): boolean {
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

/** IP del visitante según los encabezados del proxy (Vercel la pone en x-forwarded-for). */
export function ipDe(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "desconocida";
}

export const EMAIL_VALIDO = /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i;
