"use client";

import { useActionState, useState } from "react";
import { Plus, X } from "lucide-react";
import { guardarComision, type EstadoComision } from "@/app/panel/comisiones/acciones";
import { RAMOS_CANONICOS, etiquetaRamoCorta } from "@/lib/panel/etiquetas";
import { SelectorCampo } from "@/components/panel/Selector";

interface Tasa {
  id: string;
  aseguradora: string;
  ramo: string | null;
  porcentaje: number;
}

const control =
  "w-24 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-primary text-right tabular-nums outline-none focus:border-accent focus:ring-2 focus:ring-accent/25";

function Mensaje({ estado }: { estado: EstadoComision }) {
  if (!estado) return null;
  return estado.error ? (
    <p role="alert" className="text-xs text-red-700">{estado.error}</p>
  ) : (
    <p className="text-xs text-green-800">{estado.ok}</p>
  );
}

/** % general de la aseguradora. Vacío y guardar = se borra. */
function General({ aseguradora, actual }: { aseguradora: string; actual?: number }) {
  const [estado, accion, enviando] = useActionState(guardarComision, undefined);
  return (
    <form action={accion} className="flex items-center gap-2">
      <input type="hidden" name="aseguradora" value={aseguradora} />
      <label className="sr-only" htmlFor={`pct-${aseguradora}`}>% general de {aseguradora}</label>
      <div className="relative">
        <input
          id={`pct-${aseguradora}`}
          name="porcentaje"
          inputMode="decimal"
          defaultValue={actual ?? ""}
          placeholder="—"
          className={`${control} pr-7`}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-primary/40">%</span>
      </div>
      <button type="submit" disabled={enviando} className="px-3 py-2 rounded-lg bg-primary text-white text-sm font-bold disabled:opacity-60">
        {enviando ? "…" : "Guardar"}
      </button>
      <Mensaje estado={estado} />
    </form>
  );
}

function QuitarExcepcion({ t }: { t: Tasa }) {
  const [estado, accion, enviando] = useActionState(guardarComision, undefined);
  return (
    <form action={accion} className="inline-flex">
      <input type="hidden" name="aseguradora" value={t.aseguradora} />
      <input type="hidden" name="ramo" value={t.ramo ?? ""} />
      <input type="hidden" name="porcentaje" value="" />
      <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 text-accent-dark text-xs font-semibold pl-2.5 pr-1 py-1">
        {etiquetaRamoCorta(t.ramo)}: {t.porcentaje}%
        <button type="submit" disabled={enviando} aria-label={`Quitar excepción de ${etiquetaRamoCorta(t.ramo)}`} className="w-5 h-5 rounded-full hover:bg-accent/20 flex items-center justify-center">
          <X className="w-3 h-3" />
        </button>
      </span>
      {estado?.error && <Mensaje estado={estado} />}
    </form>
  );
}

function NuevaExcepcion({ aseguradora, onListo }: { aseguradora: string; onListo: () => void }) {
  const [estado, accion, enviando] = useActionState(async (p: EstadoComision, f: FormData) => {
    const r = await guardarComision(p, f);
    if (r?.ok) onListo();
    return r;
  }, undefined);
  return (
    <form action={accion} className="flex flex-wrap items-center gap-2 mt-2">
      <input type="hidden" name="aseguradora" value={aseguradora} />
      <div className="w-48">
        <SelectorCampo
          name="ramo"
          etiqueta="Ramo"
          inicial={RAMOS_CANONICOS[0]}
          opciones={RAMOS_CANONICOS.map((r) => ({ valor: r, texto: etiquetaRamoCorta(r) }))}
        />
      </div>
      <input name="porcentaje" inputMode="decimal" required placeholder="%" aria-label="Porcentaje" className={control} />
      <button type="submit" disabled={enviando} className="px-3 py-2 rounded-lg bg-primary text-white text-sm font-bold disabled:opacity-60">
        Agregar
      </button>
      <button type="button" onClick={onListo} className="text-sm text-primary/50 px-1">Cancelar</button>
      <Mensaje estado={estado} />
    </form>
  );
}

function Fila({ aseguradora, tasas }: { aseguradora: string; tasas: Tasa[] }) {
  const [agregando, setAgregando] = useState(false);
  const general = tasas.find((t) => !t.ramo);
  const excepciones = tasas.filter((t) => t.ramo);
  return (
    <li className="px-4 sm:px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="font-bold text-primary w-44 shrink-0">{aseguradora}</p>
        <General aseguradora={aseguradora} actual={general?.porcentaje} />
        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
          {excepciones.map((t) => <QuitarExcepcion key={t.id} t={t} />)}
          {!agregando && (
            <button type="button" onClick={() => setAgregando(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-primary px-2 py-1">
              <Plus className="w-3.5 h-3.5" /> % distinto por ramo
            </button>
          )}
        </div>
      </div>
      {agregando && <NuevaExcepcion aseguradora={aseguradora} onListo={() => setAgregando(false)} />}
    </li>
  );
}

export default function ComisionesCliente({ aseguradoras, tasas }: { aseguradoras: string[]; tasas: Tasa[] }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-bold text-primary">% por aseguradora</h2>
        <p className="text-sm text-slate-500">
          Escribe el % sobre la prima. Déjalo vacío si no lo sabes: esas ventas salen como &quot;sin %&quot; en Métricas en vez
          de inventar una cifra.
        </p>
      </div>
      <ul className="bg-white border border-slate-200 rounded-xl shadow-sm divide-y divide-slate-200">
        {aseguradoras.map((a) => (
          <Fila key={a} aseguradora={a} tasas={tasas.filter((t) => t.aseguradora === a)} />
        ))}
      </ul>
    </section>
  );
}
