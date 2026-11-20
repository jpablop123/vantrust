import Link from "next/link";
import { CheckCircle2, UserPlus, UserX } from "lucide-react";
import type { CargaAsesor } from "@/lib/panel/leads";
import { colorAsesor } from "@/lib/panel/colores-asesor";
import AvatarAsesor from "@/components/panel/AvatarAsesor";

/**
 * Resumen del equipo para el admin: cuántos leads tiene cada asesor y qué
 * necesita atención, en una línea. Cada tarjeta filtra la lista por ese asesor.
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

  return (
    <section aria-labelledby="carga-titulo" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="carga-titulo" className="text-base font-semibold text-primary">
          Quién tiene qué
        </h2>
        {activo && (
          <Link href={href("")} className="text-sm font-semibold text-primary hover:underline underline-offset-2">
            Ver todos
          </Link>
        )}
      </div>
      <ul className="flex gap-3 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
        {carga.map((c) => {
          const sel = activo === c.id;
          const sin = c.id === "sin";
          const pendientes = c.sinContactar + c.atrasados;
          return (
            <li key={c.id} className="shrink-0 w-[80%] snap-start sm:w-auto">
              <Link
                href={href(sel ? "" : c.id)}
                aria-current={sel ? "true" : undefined}
                title={sel ? "Quitar el filtro" : `Ver solo los leads de ${c.nombre}`}
                className={`flex h-full flex-col justify-between gap-2.5 rounded-xl border p-3.5 shadow-sm transition-all ${
                  sel
                    ? "bg-primary border-primary text-white shadow-md"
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
                  <span className={`min-w-0 flex-1 text-[15px] font-semibold leading-snug line-clamp-2 ${sel ? "text-white" : "text-primary"}`}>{c.nombre}</span>
                  <span className="text-right leading-none">
                    <span className={`block text-2xl font-bold tabular-nums ${sel ? "text-accent" : "text-primary"}`}>{c.abiertos}</span>
                    <span className={`block text-xs mt-1 ${sel ? "text-white/70" : "text-slate-600"}`}>abiertos</span>
                  </span>
                </div>

                {/* Una sola línea con lo que pide atención */}
                <p className={`text-sm font-medium ${sel ? "text-white/80" : pendientes ? "text-slate-700" : "text-emerald-700"}`}>
                  {pendientes === 0 ? (
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Al día
                    </span>
                  ) : (
                    <>
                      {c.sinContactar > 0 && (
                        <span className="inline-flex items-center gap-1.5 mr-3">
                          <span aria-hidden="true" className="w-2 h-2 rounded-full bg-red-500" />
                          {c.sinContactar} sin contactar
                        </span>
                      )}
                      {c.atrasados > 0 && (
                        <span className="inline-flex items-center gap-1.5">
                          <span aria-hidden="true" className="w-2 h-2 rounded-full bg-amber-500" />
                          {c.atrasados} {c.atrasados === 1 ? "atrasado" : "atrasados"}
                        </span>
                      )}
                    </>
                  )}
                </p>
              </Link>
            </li>
          );
        })}
        <li className="shrink-0 w-[60%] snap-start sm:w-auto">
          <Link
            href="/panel/equipo?agregar=1"
            className="flex h-full min-h-[88px] items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-3.5 text-sm font-semibold text-slate-600 hover:border-accent hover:text-primary transition-colors"
          >
            <UserPlus className="w-5 h-5" aria-hidden="true" /> Agregar asesor
          </Link>
        </li>
      </ul>
    </section>
  );
}
