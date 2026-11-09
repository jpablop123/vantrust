// Un color fijo por asesor, para reconocerlo de un vistazo en el resumen y en
// cada lead. Sale del id, así no cambia entre recargas. Sin dependencias de
// servidor: lo usan componentes de servidor y de cliente.

const PALETA = [
  "bg-sky-600 text-white",
  "bg-violet-600 text-white",
  "bg-emerald-600 text-white",
  "bg-rose-600 text-white",
  "bg-amber-500 text-primary",
  "bg-teal-600 text-white",
  "bg-indigo-600 text-white",
  "bg-fuchsia-600 text-white",
];

export function colorAsesor(id: string | null): string {
  if (!id || id === "sin") return "bg-amber-100 text-amber-800 ring-1 ring-amber-300";
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

export function inicialesAsesor(nombre: string | null): string {
  if (!nombre) return "?";
  const p = nombre.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p[1]?.[0] ?? "")).toUpperCase() || "?";
}
