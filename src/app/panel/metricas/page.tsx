import { exigirMiembro } from "@/lib/panel/sesion";
import { filtrosAnteriores, leerFiltrosMetricas, metricas } from "@/lib/panel/metricas";
import BarraPanel from "@/components/panel/BarraPanel";
import FiltrosMetricas from "@/components/panel/FiltrosMetricas";
import DesgloseTabs from "@/components/panel/DesgloseTabs";
import {
  CifraHero,
  Desglose,
  Embudo,
  Hallazgos,
  LeadsPorDia,
  RankingAsesores,
  cambio,
  hallazgos,
  pct,
  pesos,
  pesosCorto,
  tiempo,
} from "@/components/panel/GraficosMetricas";

export const dynamic = "force-dynamic";

const fechaLarga = (d: string) =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/** Porcentaje como número (para comparar en puntos). */
const tasa = (a: number, b: number) => (b ? (a / b) * 100 : null);

export default async function PanelMetricas({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const miembro = await exigirMiembro("admin");
  const filtros = leerFiltrosMetricas(await searchParams);
  const m = await metricas(filtros);
  const fa = m ? filtrosAnteriores(filtros, m) : null;
  const anterior = fa ? await metricas(fa) : null;
  // Comparar con un periodo casi vacío da variaciones absurdas (+8000 %).
  const MINIMO_COMPARABLE = 10;
  const a = anterior && anterior.total >= MINIMO_COMPARABLE ? anterior : null;

  return (
    <>
      <BarraPanel miembro={miembro} actual="metricas" />

      {/* Encabezado con las cifras clave */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-primary">Métricas</h1>
              {m && (
                <p className="text-slate-600 mt-1.5 text-[15px]">
                  Del {fechaLarga(m.desde)} al {fechaLarga(m.hasta)}
                  {a ? (
                    <> · comparado con los {Math.round((Date.parse(m.hasta) - Date.parse(m.desde)) / 864e5) + 1} días anteriores</>
                  ) : fa ? (
                    <> · el periodo anterior tiene muy pocos leads para comparar</>
                  ) : null}
                </p>
              )}
            </div>
            <FiltrosMetricas filtros={filtros} />
          </div>

          {m && (
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <CifraHero
                texto="Prima ganada"
                valor={pesosCorto(m.prima)}
                nota={pesos(m.prima)}
                cambio={a && cambio(m.prima, a.prima, "pct")}
                destacada
              />
              <CifraHero
                texto="Comisión estimada"
                valor={pesosCorto(m.comision)}
                nota={
                  m.ganadosSinTasa
                    ? `${m.ganadosSinTasa} venta${m.ganadosSinTasa === 1 ? "" : "s"} sin % · ver Comisiones`
                    : pesos(m.comision)
                }
                cambio={a && cambio(m.comision, a.comision, "pct")}
              />
              <CifraHero
                texto="Leads"
                valor={String(m.total)}
                nota={`${m.abiertosSinContactar} sin contactar`}
                cambio={a && cambio(m.total, a.total, "pct")}
              />
              <CifraHero
                texto="Contactados"
                valor={pct(m.embudo[1].n, m.total)}
                nota={`${m.embudo[1].n} de ${m.total}`}
                cambio={a && cambio(tasa(m.embudo[1].n, m.total), tasa(a.embudo[1].n, a.total), "pts")}
              />
              <CifraHero
                texto="Conversión"
                valor={pct(m.embudo[3].n, m.total)}
                nota={`${m.embudo[3].n} ganados`}
                cambio={a && cambio(tasa(m.embudo[3].n, m.total), tasa(a.embudo[3].n, a.total), "pts")}
              />
              <CifraHero
                texto="Respuesta"
                valor={tiempo(m.respuesta.mediana)}
                nota={m.respuesta.contactados ? `${pct(m.respuesta.en15, m.respuesta.contactados)} en ≤ 15 min` : "mediana"}
                cambio={a && cambio(m.respuesta.mediana, a.respuesta.mediana, "min", true)}
              />
            </div>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {!m ? (
          <p className="text-muted">El panel todavía no está conectado a la base de datos.</p>
        ) : (
          <>
            <Hallazgos frases={hallazgos(m)} />

            <div className="grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-4">
              <section className="min-w-0 bg-white border border-primary/10 rounded-2xl p-5">
                <LeadsPorDia datos={m.porDia} agrupado={m.agrupado} />
              </section>
              <section className="bg-white border border-primary/10 rounded-2xl p-5">
                <Embudo etapas={m.embudo} />
              </section>
            </div>

            <RankingAsesores filas={m.asesor} ids={m.asesorIds} />

            <DesgloseTabs
              pestanas={[
                { id: "canal", titulo: "Canal", pregunta: "¿Por dónde llegaron?", contenido: <Desglose columna="Canal" filas={m.canal} /> },
                { id: "captura", titulo: "Punto de captura", pregunta: "¿Dónde dejaron sus datos?", contenido: <Desglose columna="Punto de captura" filas={m.captura} /> },
                { id: "campana", titulo: "Campaña", pregunta: "¿Qué campaña los trajo? (utm_campaign)", contenido: <Desglose columna="Campaña" filas={m.campana} /> },
                { id: "ramo", titulo: "Ramo", pregunta: "¿Qué seguro buscaban?", contenido: <Desglose columna="Ramo" filas={m.ramo} /> },
                { id: "asesor", titulo: "Asesor", pregunta: "¿Cómo le fue a cada asesor?", contenido: <Desglose columna="Asesor" filas={m.asesor} /> },
              ]}
            />

            <p className="text-xs text-muted">
              Respuesta: mediana entre la llegada del lead y su primer contacto registrado (cuenta noches y fines de semana).
              Cotizados incluye los que se perdieron después de cotizar. El canal sale de utm_source, gclid/fbclid y el sitio de donde venía la persona.
              Las flechas comparan con el periodo anterior de la misma duración. La comisión es prima × el % configurado en Comisiones para esa aseguradora (y ramo).
            </p>
          </>
        )}
      </main>
    </>
  );
}
