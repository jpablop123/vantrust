import type { LucideIcon } from "lucide-react";

/** Encabezado de cada página del panel: título, descripción y acciones a la derecha. */
export function EncabezadoPanel({
  titulo,
  descripcion,
  acciones,
  children,
}: {
  titulo: React.ReactNode;
  descripcion?: React.ReactNode;
  acciones?: React.ReactNode;
  /** Contenido debajo del título (cifras, pestañas). */
  children?: React.ReactNode;
}) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-primary">{titulo}</h1>
            {descripcion && <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600 max-w-2xl">{descripcion}</p>}
          </div>
          {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
        </div>
        {children && <div className="mt-6">{children}</div>}
      </div>
    </header>
  );
}

/** Cifra clave en tarjeta blanca: etiqueta, número y nota. */
export function TarjetaCifra({
  icono: Icono,
  etiqueta,
  valor,
  nota,
  tono = "normal",
}: {
  icono?: LucideIcon;
  etiqueta: string;
  valor: React.ReactNode;
  nota?: React.ReactNode;
  /** "alerta" pinta el número en rojo cuando hay algo que atender. */
  tono?: "normal" | "alerta" | "destacada";
}) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        tono === "destacada" ? "border-accent/40 bg-accent/[0.08]" : "border-slate-200 bg-white"
      }`}
    >
      <p className="flex items-center gap-1.5 text-sm font-medium text-slate-600">
        {Icono && <Icono className="w-3.5 h-3.5" aria-hidden="true" />}
        {etiqueta}
      </p>
      <p className={`mt-2 text-2xl font-bold tabular-nums tracking-tight ${tono === "alerta" ? "text-red-600" : "text-primary"}`}>{valor}</p>
      {nota && <p className="mt-0.5 text-sm text-slate-600">{nota}</p>}
    </div>
  );
}
