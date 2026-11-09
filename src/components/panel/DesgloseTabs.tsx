"use client";

import { useState, type ReactNode } from "react";

/** Varias tablas de desglose en una sola tarjeta, con pestañas. */
export default function DesgloseTabs({ pestanas }: { pestanas: { id: string; titulo: string; pregunta: string; contenido: ReactNode }[] }) {
  const [activa, setActiva] = useState(pestanas[0]?.id);
  const actual = pestanas.find((p) => p.id === activa) ?? pestanas[0];
  return (
    <section className="bg-white border border-primary/10 rounded-2xl overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="font-bold text-primary text-lg">Desglose</h2>
          <p className="text-sm text-muted">{actual.pregunta}</p>
        </div>
        <div role="tablist" aria-label="Desglose por" className="flex gap-1 rounded-xl bg-primary/[0.05] p-1 overflow-x-auto max-w-full">
          {pestanas.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={p.id === actual.id}
              aria-controls={`desglose-${p.id}`}
              onClick={() => setActiva(p.id)}
              className={`shrink-0 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                p.id === actual.id ? "bg-white text-primary shadow-sm" : "text-primary/55 hover:text-primary"
              }`}
            >
              {p.titulo}
            </button>
          ))}
        </div>
      </div>
      <div id={`desglose-${actual.id}`} role="tabpanel" className="mt-4">
        {actual.contenido}
      </div>
    </section>
  );
}
