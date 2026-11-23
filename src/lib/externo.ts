// Límite de tiempo para las llamadas a servicios externos (Telegram, Meta,
// Google Sheets, Resend). Sin esto, un servicio colgado deja la función
// esperando hasta que la mate la plataforma y el aviso no queda registrado
// como fallido. Con el límite lanza un error claro y la cola lo reintenta.
// (WATI tiene el suyo en src/lib/wati.ts.)

export const TIEMPO_EXTERNO_MS = 10_000;

const mensaje = (servicio: string, ms: number) => `${servicio} no respondió en ${ms / 1000} s`;

/** fetch con límite de tiempo: si se pasa, lanza "<servicio> no respondió en N s". */
export async function fetchConTiempo(
  servicio: string,
  url: string,
  init: RequestInit = {},
  ms = TIEMPO_EXTERNO_MS
): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
  } catch (e) {
    // AbortSignal.timeout rechaza con un DOMException llamado "TimeoutError".
    if (e instanceof Error && e.name === "TimeoutError") throw new Error(mensaje(servicio, ms));
    throw e;
  }
}

/**
 * Carrera contra el reloj para SDKs que no aceptan signal (Resend). La llamada
 * no se cancela, pero quien espera deja de hacerlo y recibe el error.
 */
export function conTiempo<T>(servicio: string, promesa: Promise<T>, ms = TIEMPO_EXTERNO_MS): Promise<T> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => rechazar(new Error(mensaje(servicio, ms))), ms);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(reloj));
}
