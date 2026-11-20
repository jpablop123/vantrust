import Link from "next/link";
import { CircleAlert, Clock, Trophy, UserX } from "lucide-react";
import type { CargaAsesor } from "@/lib/panel/leads";
import { colorAsesor } from "@/lib/panel/colores-asesor";
import AvatarAsesor from "@/components/panel/AvatarAsesor";

/**
 * Resumen del equipo para el admin: cuántos leads tiene cada asesor y cuántos
 * necesitan atención. Cada tarjeta filtra la lista por ese asesor.
 */
export default function CargaEquipo({
  carga,
  activo,
  href,
}: {
  carga: CargaAsesor[];
  /** Filtro de asesor actual ("", uuid o "sin"). */
  activo: string;
  href: (asesor: string) => string;
}) {
  if (!carga.length) return null;
  const totalAbiertos = carga.reduce((n, c) => n + c.abiertos, 0);

  return (
    <section aria-labelledby="carga-titulo" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="carga-titulo" className="text-sm font-bold uppercase tracking-[0.12em] text-primary/50">
          Quién tiene qué
        </h2>
        {activo && (
          <Link href={href("")} className="text-sm font-semibold text-primary/60 hover:text-primary underline underline-offset-2">
            Ver todos los asesores
          </Link>
        )}
      </div>
      <ul className="flex gap-3 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
        {carga.map((c) => {
          const sel = activo === c.id;
          const sin = c.id === "sin";
          const parte = totalAbiertos ? Math.round((c.abiertos / totalAbiertos) * 100) : 0;
          return (
            <li key={c.id} className="shrink-0 w-[82%] snap-start sm:w-auto">
              <Link
                href={href(sel ? "" : c.id)}
                aria-current={sel ? "true" : undefined}
                title={sel ? "Quitar el filtro" : `Ver solo los leads de ${c.nombre}`}
                className={`group block h-full rounded-xl border p-4 shadow-sm transition-all ${
                  sel
                    ? "bg-primary border-primary text-white shadow-lg shadow-primary/20"
                    : sin && c.abiertos
                      ? "bg-amber-50 border-amber-300 hover:border-amber-400"
                      : "bg-white border-slate-200 hover:border-slate-300 hover:shadow-md"
                }`}
              >
                <div className="flex items-center gap-3">
                  {sin ? (
                    <span aria-hidden="true" className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${colorAsesor(c.id)}`}>
                      <UserX className="w-5 h-5" />
                    </span>
                  ) : (
                    <AvatarAsesor nombre={c.nombre} id={c.id} className="w-10 h-10 text-sm" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={`block font-bold truncate ${sel ? "text-white" : "text-primary"}`}>{c.nombre}</span>
                    <span className={`block text-xs ${sel ? "text-white/60" : "text-muted"}`}>
                      {sin ? "Nadie los está atendiendo" : `${parte}% de los abiertos`}
                    </span>
                  </span>
                  <span className="text-right leading-none">
                    <span className={`block text-3xl font-bold tabular-nums ${sel ? "text-accent" : "text-primary"}`}>{c.abiertos}</span>
                    <span className={`block text-[11px] mt-1 ${sel ? "text-white/60" : "text-muted"}`}>abiertos</span>
                  </span>
                </div>

                {!sin && (
                  <div className={`mt-3 h-1.5 rounded-full overflow-hidden ${sel ? "bg-white/15" : "bg-primary/[0.06]"}`} aria-hidden="true">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${parte}%` }} />
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <Dato
                    icono={CircleAlert}
                    n={c.sinContactar}
                    texto="sin contactar"
                    alerta="bg-red-100 text-red-700"
                    sel={sel}
                  />
                  <Dato icono={Clock} n={c.atrasados} texto={c.atrasados === 1 ? "atrasado" : "atrasados"} alerta="bg-orange-100 text-orange-700" sel={sel} />
                  {!sin && (
                    <Dato
                      icono={Trophy}
                      n={c.ganados30}
                      texto={c.ganados30 === 1 ? "ganado · 30 d" : "ganados · 30 d"}
                      alerta="bg-emerald-100 text-emerald-700"
                      sel={sel}
                    />
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Dato({
  icono: Icono,
  n,
  texto,
  alerta,
  sel,
}: {
  icono: typeof Clock;
  n: number;
  texto: string;
  alerta: string;
  sel: boolean;
}) {
  const color = sel ? "bg-white/10 text-white/80" : n ? alerta : "bg-primary/[0.04] text-primary/40";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${color}`}>
      <Icono className="w-3 h-3" aria-hidden="true" />
      <span className="tabular-nums">{n}</span> {texto}
    </span>
  );
}
