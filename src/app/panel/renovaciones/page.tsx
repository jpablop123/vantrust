import { CalendarClock, CircleAlert, Inbox, RefreshCw } from "lucide-react";
import { exigirMiembro } from "@/lib/panel/sesion";
import { entraAlPanel, renovacionesPanel, type RenovacionPanel } from "@/lib/panel/renovaciones-panel";
import { RAMO_RENOVACION_LABEL } from "@/lib/renovaciones";
import BarraPanel from "@/components/panel/BarraPanel";
import WhatsAppIcon from "@/components/WhatsAppIcon";

export const dynamic = "force-dynamic";

const fecha = (d: string) =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${d.slice(0, 10)}T00:00:00Z`))
    .replace(/\s/g, " ");

const faltan = (dias: number) =>
  dias < 0 ? `venció hace ${-dias} día${dias === -1 ? "" : "s"}` : dias === 0 ? "vence hoy" : `en ${dias} día${dias === 1 ? "" : "s"}`;

const ESTADO: Record<RenovacionPanel["estado"], { texto: (r: RenovacionPanel) => string; clase: string }> = {
  en_panel: { texto: () => "En el panel", clase: "bg-emerald-100 text-emerald-800" },
  programada: { texto: (r) => `Entra al panel el ${fecha(entraAlPanel(r.fecha_vencimiento))}`, clase: "bg-sky-50 text-sky-800" },
  vencida: { texto: () => "Vencida sin gestionar", clase: "bg-red-100 text-red-700" },
};

/** Todas las renovaciones que dejaron en /renovacion, con su fecha y su estado. */
export default async function RenovacionesPage() {
  const yo = await exigirMiembro("admin");
  const lista = await renovacionesPanel();
  const proximas = lista.filter((r) => r.dias >= 0);
  const vencidas = lista.filter((r) => r.dias < 0);

  const resumen = [
    { icono: Inbox, valor: lista.length, texto: "renovaciones registradas", nota: "desde el formulario de la web" },
    { icono: RefreshCw, valor: lista.filter((r) => r.estado === "en_panel").length, texto: "ya en el panel", nota: "como lead asignado" },
    { icono: CalendarClock, valor: proximas.filter((r) => r.dias <= 90).length, texto: "vencen en 90 días", nota: "oportunidades cercanas" },
    { icono: CircleAlert, valor: vencidas.filter((r) => r.estado === "vencida").length, texto: "vencidas sin gestionar", nota: "revísalas" },
  ];

  return (
    <>
      <BarraPanel miembro={yo} actual="renovaciones" />
      <header className="bg-primary bg-grid text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Panel comercial</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mt-1">Renovaciones</h1>
          <p className="text-white/55 mt-1.5 text-sm max-w-2xl">
            Quienes dejaron la fecha de vencimiento de su póliza en la web. Cada una entra al panel como lead 30 días antes de vencer, con su código JP.
          </p>
          <ul className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {resumen.map(({ icono: Icono, valor, texto, nota }) => (
              <li key={texto} className="rounded-2xl p-4 sm:p-5 bg-white/[0.06] ring-1 ring-white/10">
                <Icono className="w-5 h-5 text-accent" aria-hidden="true" />
                <p className="mt-3 text-3xl sm:text-4xl font-bold tabular-nums">{valor}</p>
                <p className="text-sm text-white/80">{texto}</p>
                <p className="text-xs text-white/45 mt-0.5">{nota}</p>
              </li>
            ))}
          </ul>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {lista.length === 0 ? (
          <p className="text-muted text-sm bg-white border border-dashed border-primary/15 rounded-2xl p-6">
            Todavía nadie ha registrado una renovación en la web.
          </p>
        ) : (
          <div className="bg-white rounded-2xl border border-primary/10 overflow-hidden">
            <div aria-hidden="true" className="hidden md:grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_2.5rem] gap-4 px-5 py-2.5 bg-primary/[0.03] text-[11px] font-bold uppercase tracking-[0.1em] text-primary/45">
              <span>Cliente</span>
              <span>Póliza</span>
              <span>Vence</span>
              <span>Estado</span>
              <span />
            </div>
            <ul className="divide-y divide-primary/[0.07]">
              {[...proximas, ...vencidas].map((r) => {
                const e = ESTADO[r.estado];
                return (
                  <li key={r.id} className="grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_2.5rem] gap-x-4 gap-y-1.5 items-center px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="flex items-baseline gap-1.5 min-w-0">
                        <span className="font-bold text-primary truncate">{r.nombre}</span>
                        <span title="Registro de la página web" className="shrink-0 font-mono text-[10px] font-bold tracking-wide text-accent-dark bg-accent/10 rounded px-1.5 py-0.5">
                          {r.referencia}
                        </span>
                      </p>
                      <p className="text-sm text-muted">{r.telefono} · registrada el {fecha(r.created_at)}</p>
                    </div>
                    <div className="text-sm min-w-0">
                      <p className="font-semibold text-primary">{RAMO_RENOVACION_LABEL[r.ramo] ?? r.ramo}</p>
                      <p className="text-muted truncate">
                        {[r.aseguradora_actual, r.placa].filter(Boolean).join(" · ") || "Sin aseguradora indicada"}
                      </p>
                    </div>
                    <div className="text-sm">
                      <p className="font-semibold text-primary tabular-nums">{fecha(r.fecha_vencimiento)}</p>
                      <p className={r.dias < 0 ? "text-red-700" : r.dias <= 30 ? "text-orange-700 font-semibold" : "text-muted"}>{faltan(r.dias)}</p>
                    </div>
                    <div>
                      <span className={`inline-block text-xs font-semibold rounded-full px-2.5 py-1 ${e.clase}`}>{e.texto(r)}</span>
                    </div>
                    <a
                      href={`https://wa.me/57${r.telefono}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp a ${r.nombre}`}
                      title="Abrir WhatsApp"
                      className="justify-self-start md:justify-self-end w-9 h-9 rounded-full bg-green-600 hover:bg-green-500 text-white flex items-center justify-center transition-colors"
                    >
                      <WhatsAppIcon className="w-4 h-4" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </main>
    </>
  );
}
