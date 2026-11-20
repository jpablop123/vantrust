// Supabase entrega como máximo 1.000 filas por pedido (max_rows). Sin esto,
// una consulta con .limit(20000) se corta en 1.000 sin avisar y las cifras
// salen mal en cuanto hay muchos leads.

const PAGINA = 1000;

type Respuesta = PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;

/** Trae todas las filas, de 1.000 en 1.000. `armar` recibe el rango [desde, hasta]. */
export async function todas<T>(etiqueta: string, armar: (desde: number, hasta: number) => Respuesta, tope = 100_000): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; desde < tope; desde += PAGINA) {
    const { data, error } = await armar(desde, desde + PAGINA - 1);
    if (error) throw new Error(`${etiqueta}: ${error.message}`);
    filas.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGINA) break;
  }
  return filas;
}

/** Parte una lista en trozos (p. ej. ids para un .in(), que va en la URL). */
export function trozos<T>(xs: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}
