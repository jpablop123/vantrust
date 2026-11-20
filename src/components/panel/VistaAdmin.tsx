import Link from "next/link";
import TarjetaLead from "@/components/panel/TarjetaLead";
import FiltrosAdmin from "@/components/panel/FiltrosAdmin";
import MoverLeads from "@/components/panel/MoverLeads";
import OrdenAdmin from "@/components/panel/OrdenAdmin";
import CargaEquipo from "@/components/panel/CargaEquipo";
import Paginacion from "@/components/panel/Paginacion";
import { ChevronDown } from "lucide-react";
import { POR_PAGINA, cargaEquipo, equipo, eventosDe, leadsAdmin, type FiltrosAdmin as Filtros, type Pestana } from "@/lib/panel/leads";

const PRINCIPALES: [Pestana, string][] = [
  ["abiertos", "Abiertos"], ["nuevo", "Nuevos"], ["contactado", "Contactados"], ["cotizado", "Cotizados"],
];
const CERRADAS: [Pestana, string][] = [["ganado", "Ganados"], ["perdido", "Perdidos"], ["todos", "Todos"]];

function Cuenta({ n, activa }: { n: number; activa: boolean }) {
  return (
    <span className={`rounded-full px-1.5 text-xs font-semibold tabular-nums leading-5 ${activa ? "bg-primary text-white" : "bg-slate-100 text-slate-600"}`}>{n}</span>
  );
}

function Pestania({ href, activa, texto, n }: { href: string; activa: boolean; texto: string; n: number }) {
  return (
    <Link
      href={href}
      aria-current={activa ? "page" : undefined}
      className={`shrink-0 flex items-center gap-1.5 px-3 py-2.5 -mb-px border-b-2 text-sm font-semibold transition-colors ${
        activa ? "border-primary text-primary" : "border-transparent text-slate-500 hover:text-primary"
      }`}
    >
      {texto} <Cuenta n={n} activa={activa} />
    </Link>
  );
}

/** Todos los leads para el admin, con filtros, reasignación y paginación. */
export default async function VistaAdmin({
  filtros,
  sp,
  nombreMiembro,
}: {
  filtros: Filtros;
  sp: Record<string, string | string[] | undefined>;
  nombreMiembro: string;
}) {
  const [{ leads, total, conteos, ramos }, miembros, carga] = await Promise.all([leadsAdmin(filtros), equipo(), cargaEquipo()]);
  const eventos = await eventosDe(leads.map((l) => l.id));
  const asesores = miembros.filter((m) => m.rol === "asesor" && m.acceso);

  const url = (cambios: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v && k !== "lead") p.set(k, v);
    for (const [k, v] of Object.entries(cambios)) { if (v) p.set(k, v); else p.delete(k); }
    return `/panel${p.toString() ? `?${p}` : ""}`;
  };
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const cerrada = CERRADAS.some(([k]) => k === filtros.etapa);
  const ahora = new Date().toISOString();

  return (
    <div className="space-y-5">
      {filtros.lead && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm bg-accent/10 border border-accent/30 rounded-xl px-4 py-3">
          <span className="text-primary">{leads.length ? "Estás viendo el lead del aviso." : "Ese lead ya no existe."}</span>
          <Link href="/panel" className="font-bold text-primary underline underline-offset-2">Ver todos los leads</Link>
        </div>
      )}
      {!filtros.lead && <CargaEquipo carga={carga} activo={filtros.asesor} href={(a) => url({ asesor: a, pagina: "" })} />}

      <FiltrosAdmin filtros={filtros} asesores={asesores} ramos={ramos} />

      {/* Etapas: pestañas simples; lo cerrado va en un menú */}
      <div className="flex items-end border-b border-slate-200 -mx-4 px-4 sm:mx-0 sm:px-0">
      <nav aria-label="Etapas" className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto [scrollbar-width:none]">
        {PRINCIPALES.map(([k, t]) => (
          <Pestania key={k} href={url({ etapa: k === "abiertos" ? "" : k, pagina: "" })} activa={filtros.etapa === k} texto={t} n={conteos[k] ?? 0} />
        ))}
      </nav>
        {/* Fuera de la fila que se desliza, para que su menú no quede recortado */}
        <details className="relative shrink-0 group">
          <summary
            className={`list-none cursor-pointer [&::-webkit-details-marker]:hidden flex items-center gap-1.5 px-3 py-2.5 -mb-px border-b-2 text-sm font-semibold transition-colors ${
              cerrada ? "border-primary text-primary" : "border-transparent text-slate-500 hover:text-primary"
            }`}
          >
            {cerrada ? CERRADAS.find(([k]) => k === filtros.etapa)?.[1] : "Cerrados"}
            {cerrada && <Cuenta n={conteos[filtros.etapa] ?? 0} activa />}
            <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="absolute right-0 z-20 mt-1 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
            {CERRADAS.map(([k, t]) => (
              <Link
                key={k}
                href={url({ etapa: k, pagina: "" })}
                aria-current={filtros.etapa === k ? "page" : undefined}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium ${filtros.etapa === k ? "bg-slate-100 text-primary" : "text-slate-600 hover:bg-slate-50 hover:text-primary"}`}
              >
                {t} <span className="tabular-nums text-slate-500">{conteos[k] ?? 0}</span>
              </Link>
            ))}
          </div>
        </details>
      </div>

      {/* Una sola fila de acciones discreta */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-slate-600">
          <b className="text-primary">{total}</b> {total === 1 ? "lead" : "leads"}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <MoverLeads asesores={asesores.map((a) => ({ id: a.id, nombre: a.nombre, abiertos: a.abiertos }))} />
          <OrdenAdmin valor={filtros.orden} />
        </div>
      </div>

      {leads.length ? (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-sm">
          <div aria-hidden="true" className="hidden sm:flex items-center gap-3 px-5 py-3 bg-slate-50 text-xs font-semibold text-slate-600">
            <span className="flex-1">Cliente</span>
            <span className="text-right">Qué sigue · Llegó</span>
            <span className="w-36 pl-3">Asignado a</span>
            <span className="w-9" />
            <span className="w-5" />
          </div>
          {leads.map((l) => (
            <TarjetaLead
              key={l.id}
              lead={l}
              eventos={eventos[l.id] ?? []}
              ahora={ahora}
              verAsesor
              nombreMiembro={nombreMiembro}
              asesores={asesores}
              abrirInicial={l.id === filtros.lead}
            />
          ))}
        </div>
      ) : (
        <p className="text-slate-500 text-sm bg-white border border-dashed border-slate-300 rounded-xl p-6">
          No hay leads con estos filtros.
        </p>
      )}

      <Paginacion
        pagina={filtros.pagina}
        paginas={paginas}
        total={total}
        porPagina={POR_PAGINA}
        href={(n) => url({ pagina: n > 1 ? String(n) : "" })}
      />
    </div>
  );
}
