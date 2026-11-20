"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import type { FiltrosAdmin as Filtros } from "@/lib/panel/leads";
import Selector from "@/components/panel/Selector";
import { etiquetaRamo } from "@/lib/panel/etiquetas";

const RANGOS: [string, string][] = [["todo", "Siempre"], ["hoy", "Hoy"], ["7d", "Últimos 7 días"], ["30d", "Últimos 30 días"]];

const control = "px-3 py-2.5 rounded-xl border border-primary/15 bg-white text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25";

/** Filtros del admin: viven en la URL, así se pueden compartir y recargar. */
export default function FiltrosAdmin({
  filtros,
  asesores,
  ramos = [],
}: {
  filtros: Filtros;
  asesores: { id: string; nombre: string }[];
  /** Conteo por tipo de seguro (con los demás filtros y la etapa actual). */
  ramos?: { ramo: string; n: number }[];
}) {
  const router = useRouter();
  const ruta = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(filtros.q);

  const poner = (cambios: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(cambios)) { if (v) p.set(k, v); else p.delete(k); }
    p.delete("pagina");
    p.delete("lead");
    router.push(`${ruta}${p.toString() ? `?${p}` : ""}`);
  };

  // Búsqueda con espera corta para no consultar en cada tecla.
  useEffect(() => {
    if (q === filtros.q) return;
    const t = setTimeout(() => poner({ q }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const hayFiltros = filtros.asesor || filtros.ramo || filtros.rango !== "todo" || filtros.desde || filtros.hasta || filtros.campana || filtros.q;
  // Cuántos filtros (además de la búsqueda) están puestos.
  const activos = [filtros.asesor, filtros.rango !== "todo" || filtros.desde || filtros.hasta, filtros.campana].filter(Boolean).length;
  // Los filtros avanzados van plegados; se abren solos si alguno está puesto.
  const [abierto, setAbierto] = useState(activos > 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap sm:flex-nowrap gap-2">
        <label className="basis-full sm:basis-auto flex-1 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
          <Search className="w-4 h-4 text-slate-400" aria-hidden="true" />
          <span className="sr-only">Buscar</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, teléfono o código (JP1001)" className="flex-1 min-w-0 bg-transparent outline-none text-primary text-[15px] placeholder-slate-400" />
        </label>
        {/* Tipo de seguro: un solo desplegable, con cuántos hay de cada uno */}
        <div className="flex-1 sm:flex-none sm:w-60">
          <Selector
            etiqueta="Tipo de seguro"
            valor={filtros.ramo}
            onCambio={(v) => poner({ ramo: v })}
            opciones={[
              { valor: "", texto: `Todos los seguros · ${ramos.reduce((s, r) => s + r.n, 0)}` },
              ...ramos.map((r) => ({ valor: r.ramo, texto: `${etiquetaRamo(r.ramo)} · ${r.n}` })),
              ...(filtros.ramo && !ramos.some((r) => r.ramo === filtros.ramo) ? [{ valor: filtros.ramo, texto: `${etiquetaRamo(filtros.ramo)} · 0` }] : []),
            ]}
          />
        </div>
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          className={`shrink-0 inline-flex items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold shadow-sm transition-colors ${
            abierto || activos ? "border-primary bg-primary text-white" : "border-slate-200 bg-white text-primary hover:border-slate-300"
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Filtros</span>
          {activos > 0 && <span className="rounded-full bg-accent text-primary text-[11px] font-bold px-1.5 leading-5">{activos}</span>}
          <ChevronDown className={`w-4 h-4 transition-transform ${abierto ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      </div>
      {abierto && (
      <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-3 shadow-sm">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
        <Selector
          etiqueta="Asesor"
          valor={filtros.asesor}
          onCambio={(v) => poner({ asesor: v })}
          opciones={[{ valor: "", texto: "Todos los asesores" }, { valor: "sin", texto: "Sin asignar" }, ...asesores.map((a) => ({ valor: a.id, texto: a.nombre }))]}
        />
        <Selector
          etiqueta="Fecha"
          valor={filtros.desde || filtros.hasta ? "" : filtros.rango}
          placeholder="Fechas a mano"
          onCambio={(v) => poner({ rango: v === "todo" ? "" : v, desde: "", hasta: "" })}
          opciones={RANGOS.map(([valor, texto]) => ({ valor, texto }))}
        />
        <input aria-label="Campaña" defaultValue={filtros.campana} placeholder="Campaña (utm)" onBlur={(e) => e.target.value !== filtros.campana && poner({ campana: e.target.value })} onKeyDown={(e) => e.key === "Enter" && poner({ campana: e.currentTarget.value })} className={control} />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-primary/70">
        <span>Entre</span>
        <input type="date" aria-label="Desde" defaultValue={filtros.desde} onChange={(e) => poner({ desde: e.target.value, rango: "" })} className={control} />
        <span>y</span>
        <input type="date" aria-label="Hasta" defaultValue={filtros.hasta} onChange={(e) => poner({ hasta: e.target.value, rango: "" })} className={control} />
        {hayFiltros && (
          <button type="button" onClick={() => { setQ(""); router.push(ruta); }} className="ml-auto inline-flex items-center gap-1 text-primary/60 hover:text-primary font-semibold">
            <X className="w-4 h-4" /> Quitar filtros
          </button>
        )}
      </div>
      </div>
      )}
    </div>
  );
}
