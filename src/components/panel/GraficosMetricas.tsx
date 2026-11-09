import { ArrowDown, ArrowDownRight, ArrowUpRight, Lightbulb, Minus, Trophy } from "lucide-react";
import type { Fila, Metricas } from "@/lib/panel/metricas";
import { colorAsesor, inicialesAsesor } from "@/lib/panel/colores-asesor";

export const pesos = (n: number) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n).replace(/\s/g, " ");
/** Pesos abreviados para cifras grandes: "$ 33,6 M". */
export const pesosCorto = (n: number) =>
  n >= 1e6 ? `$ ${(n / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M` : pesos(n);
export const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "–");

/** Minutos legibles: "8 min", "2 h 10 min", "1,5 días". */
export function tiempo(min: number | null) {
  if (min === null) return "–";
  if (min < 60) return `${Math.round(min)} min`;
  if (min < 24 * 60) {
    const h = Math.floor(min / 60), m = Math.round(min % 60);
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  return `${(min / 1440).toLocaleString("es-CO", { maximumFractionDigits: 1 })} días`;
}

// Colores de las series (validados: se distinguen con daltonismo y tienen
// contraste ≥ 3:1 sobre blanco). Siempre van con leyenda.
const SERIE_LEADS = "bg-primary-light";
const SERIE_GANADOS = "bg-accent-dark";

// ── Cifras del encabezado ───────────────────────────────────────────────────

export interface Cambio {
  /** "+12 %", "−3 pts", "−8 min". */
  texto: string;
  /** true = mejoró, false = empeoró, null = igual. */
  mejor: boolean | null;
}

/** Variación entre dos valores. `menosEsMejor` para tiempos de respuesta. */
export function cambio(actual: number | null, antes: number | null, modo: "pct" | "pts" | "min", menosEsMejor = false): Cambio | null {
  if (actual === null || antes === null) return null;
  const d = actual - antes;
  const signo = d > 0 ? "+" : d < 0 ? "−" : "";
  let texto: string;
  if (modo === "pct") {
    if (!antes) return actual ? { texto: "nuevo", mejor: !menosEsMejor } : null;
    texto = `${signo}${Math.abs(Math.round((d / antes) * 100))} %`;
  } else if (modo === "pts") texto = `${signo}${Math.abs(Math.round(d))} pts`;
  else texto = `${signo}${tiempo(Math.abs(d))}`;
  const igual = modo === "pts" ? Math.round(d) === 0 : modo === "min" ? Math.abs(d) < 1 : Math.round((d / (antes || 1)) * 100) === 0;
  return { texto: igual ? "igual" : texto, mejor: igual ? null : (d > 0) !== menosEsMejor };
}

/** Cifra grande sobre fondo oscuro, con la variación frente al periodo anterior. */
export function CifraHero({
  texto,
  valor,
  nota,
  cambio,
  destacada = false,
}: {
  texto: string;
  valor: string;
  nota?: string;
  cambio?: Cambio | null;
  destacada?: boolean;
}) {
  const Icono = !cambio || cambio.mejor === null ? Minus : (cambio.texto.startsWith("−") ? ArrowDownRight : ArrowUpRight);
  return (
    <div className={`rounded-2xl p-4 sm:p-5 ${destacada ? "bg-accent text-primary" : "bg-white/[0.06] ring-1 ring-white/10"}`}>
      <p className={`text-xs font-semibold uppercase tracking-[0.12em] ${destacada ? "text-primary/70" : "text-white/55"}`}>{texto}</p>
      <p className={`text-3xl sm:text-4xl font-bold mt-2 tabular-nums tracking-tight ${destacada ? "text-primary" : "text-white"}`}>{valor}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {cambio && (
          <span
            title="Frente al periodo anterior de la misma duración"
            className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold ${
              cambio.mejor === null
                ? destacada ? "bg-primary/10 text-primary/70" : "bg-white/10 text-white/70"
                : cambio.mejor
                  ? destacada ? "bg-primary text-emerald-300" : "bg-emerald-400/15 text-emerald-300"
                  : destacada ? "bg-primary text-red-300" : "bg-red-400/15 text-red-300"
            }`}
          >
            <Icono className="w-3 h-3" aria-hidden="true" />
            {cambio.texto}
            <span className="sr-only">{cambio.mejor === null ? "" : cambio.mejor ? " (mejoró)" : " (empeoró)"}</span>
          </span>
        )}
        {nota && <span className={destacada ? "text-primary/70" : "text-white/50"}>{nota}</span>}
      </div>
    </div>
  );
}

// ── Leads por día ──────────────────────────────────────────────────────────

/** Columnas por día (o semana): leads, y la parte que terminó ganada. Valor al pasar el cursor. */
export function LeadsPorDia({ datos, agrupado }: { datos: Metricas["porDia"]; agrupado: Metricas["agrupado"] }) {
  const max = Math.max(1, ...datos.map((d) => d.n));
  const tope = Math.max(1, Math.ceil(max / 5) * 5);
  const cadaCuanto = Math.ceil(datos.length / 8);
  const total = datos.reduce((s, d) => s + d.n, 0);
  const promedio = datos.length ? total / datos.length : 0;
  const pico = datos.reduce((a, d) => (d.n > a.n ? d : a), datos[0] ?? { n: 0, etiqueta: "", dia: "", ganados: 0 });
  const unidad = agrupado === "semana" ? "semana" : "día";

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h2 className="font-bold text-primary text-lg">Leads por {unidad}</h2>
          <p className="text-sm text-muted">
            Promedio <b className="text-primary tabular-nums">{promedio.toLocaleString("es-CO", { maximumFractionDigits: 1 })}</b> por {unidad}
            {pico.n > 0 && <> · pico de <b className="text-primary tabular-nums">{pico.n}</b> el {pico.etiqueta.replace("Semana del ", "")}</>}
          </p>
        </div>
        <ul className="flex items-center gap-4 text-xs text-primary/70" aria-label="Leyenda">
          <li className="flex items-center gap-1.5"><span className={`w-3 h-3 rounded-[3px] ${SERIE_LEADS}`} aria-hidden="true" /> Leads</li>
          <li className="flex items-center gap-1.5"><span className={`w-3 h-3 rounded-[3px] ${SERIE_GANADOS}`} aria-hidden="true" /> Ganados</li>
        </ul>
      </div>

      <div className="pl-7">
        <div className="relative h-64 flex items-end gap-[2px] border-b border-primary/15">
          {[0.5, 1].map((f) => (
            <div key={f} className="absolute inset-x-0 border-t border-primary/[0.07] pointer-events-none" style={{ bottom: `${f * 100}%` }}>
              <span className="absolute -top-2 -left-1 -translate-x-full text-[10px] text-muted tabular-nums">{Math.round(tope * f)}</span>
            </div>
          ))}
          {promedio > 0 && (
            <div className="absolute inset-x-0 border-t-2 border-dashed border-accent/70 pointer-events-none z-[1]" style={{ bottom: `${(promedio / tope) * 100}%` }}>
              <span className="absolute -top-5 right-0 text-[10px] font-semibold text-accent-dark bg-white/90 px-1 rounded">promedio</span>
            </div>
          )}
          {datos.map((d) => {
            const resto = d.n - d.ganados;
            return (
              <div
                key={d.dia}
                className="group relative flex-1 min-w-0 h-full flex flex-col justify-end outline-none"
                tabIndex={0}
                aria-label={`${d.etiqueta}: ${d.n} leads, ${d.ganados} ganados`}
              >
                <div className="absolute inset-0 rounded-t-md group-hover:bg-primary/[0.04] group-focus:bg-primary/[0.04]" aria-hidden="true" />
                {resto > 0 && (
                  <div
                    className={`relative w-full ${SERIE_LEADS} ${d.ganados ? "rounded-t-[4px] mb-[2px]" : "rounded-t-[4px]"} group-hover:brightness-125 transition`}
                    style={{ height: `${(resto / tope) * 100}%`, minHeight: 2 }}
                  />
                )}
                {d.ganados > 0 && (
                  <div
                    className={`relative w-full ${SERIE_GANADOS} ${resto ? "" : "rounded-t-[4px]"} group-hover:brightness-110 transition`}
                    style={{ height: `${(d.ganados / tope) * 100}%`, minHeight: 2 }}
                  />
                )}
                <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block group-focus:block z-10 whitespace-nowrap rounded-lg bg-primary text-white text-xs px-3 py-2 shadow-xl">
                  <p className="font-semibold text-white/70 mb-0.5">{d.etiqueta}</p>
                  <p><b className="tabular-nums">{d.n}</b> {d.n === 1 ? "lead" : "leads"}</p>
                  <p className="text-accent-light"><b className="tabular-nums">{d.ganados}</b> {d.ganados === 1 ? "ganado" : "ganados"}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex gap-[2px] mt-1.5">
          {datos.map((d, i) => (
            <span
              key={d.dia}
              // En celular, la mitad de las fechas: si no, se montan unas sobre otras.
              className={`flex-1 min-w-0 text-[10px] text-muted text-center whitespace-nowrap overflow-visible ${i % (cadaCuanto * 2) === 0 ? "" : "invisible sm:visible"}`}
            >
              {i % cadaCuanto === 0 ? d.etiqueta.replace("Semana del ", "") : ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Embudo ─────────────────────────────────────────────────────────────────

/** Embudo de verdad: cada etapa más angosta, con el paso entre etapas. */
export function Embudo({ etapas }: { etapas: Metricas["embudo"] }) {
  const total = etapas[0]?.n || 1;
  return (
    <div>
      <h2 className="font-bold text-primary text-lg">Embudo</h2>
      <p className="text-sm text-muted mb-5">De cada 100 leads, cuántos llegan a cada etapa.</p>
      <ol>
        {etapas.map((e, i) => {
          const ancho = 45 + (e.n / total) * 55;
          const ultimo = i === etapas.length - 1;
          return (
            <li key={e.etapa}>
              {i > 0 && (
                <p className="flex items-center justify-center gap-1 py-1.5 text-xs text-muted tabular-nums">
                  <ArrowDown className="w-3.5 h-3.5 text-accent-dark" aria-hidden="true" />
                  <b className="text-primary">{pct(e.n, etapas[i - 1].n)}</b> pasan a {e.etapa.toLowerCase()}
                </p>
              )}
              <div
                className={`mx-auto rounded-xl px-4 py-2.5 flex items-center justify-between gap-2 ${ultimo ? "bg-accent text-primary" : "bg-primary text-white"}`}
                style={{ width: `${ancho}%`, opacity: ultimo ? 1 : 1 - i * 0.12 }}
              >
                <span className="text-sm font-semibold truncate">{e.etapa}</span>
                <span className="text-lg font-bold tabular-nums">{e.n}</span>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-center text-sm text-muted">
        Conversión total <b className="text-primary text-base tabular-nums">{pct(etapas.at(-1)?.n ?? 0, total)}</b>
      </p>
    </div>
  );
}

// ── Ranking de asesores ────────────────────────────────────────────────────

/** Una tarjeta por asesor, ordenadas por prima ganada y luego por ganados. */
export function RankingAsesores({ filas, ids }: { filas: Fila[]; ids: Record<string, string> }) {
  const lista = [...filas].sort((a, b) => b.prima - a.prima || b.ganados - a.ganados || b.leads - a.leads);
  const maxPrima = Math.max(1, ...lista.map((f) => f.prima));
  if (!lista.length) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold text-primary text-lg flex items-center gap-2">
          <Trophy className="w-5 h-5 text-accent-dark" aria-hidden="true" /> Ranking de asesores
        </h2>
        <p className="text-xs text-muted">Por prima ganada en el periodo</p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
        {lista.map((f, i) => {
          const id = ids[f.clave] ?? (f.clave === "Sin asignar" ? "sin" : f.clave);
          const lider = i === 0 && f.prima > 0;
          return (
            <li
              key={f.clave}
              className={`relative rounded-2xl p-5 border ${lider ? "bg-primary border-primary text-white shadow-xl shadow-primary/15" : "bg-white border-primary/10"}`}
            >
              <div className="flex items-center gap-3">
                <span className={`text-sm font-bold tabular-nums w-6 ${lider ? "text-accent" : "text-primary/35"}`}>#{i + 1}</span>
                <span aria-hidden="true" className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold ${colorAsesor(id)}`}>
                  {inicialesAsesor(f.clave)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block font-bold truncate ${lider ? "text-white" : "text-primary"}`}>{f.clave}</span>
                  <span className={`block text-xs ${lider ? "text-white/60" : "text-muted"}`}>{f.leads} leads atendidos</span>
                </span>
                {lider && <Trophy className="w-6 h-6 text-accent shrink-0" aria-label="Primer lugar" />}
              </div>

              <p className={`mt-4 text-2xl font-bold tabular-nums ${lider ? "text-accent" : "text-primary"}`}>{f.prima ? pesos(f.prima) : "$ 0"}</p>
              <div className={`mt-2 h-1.5 rounded-full overflow-hidden ${lider ? "bg-white/15" : "bg-primary/[0.06]"}`} aria-hidden="true">
                <div className="h-full rounded-full bg-accent" style={{ width: `${(f.prima / maxPrima) * 100}%` }} />
              </div>

              <dl className={`mt-4 grid grid-cols-3 gap-2 text-center rounded-xl py-2.5 ${lider ? "bg-white/[0.07]" : "bg-background/60"}`}>
                {([
                  ["Ganados", String(f.ganados)],
                  ["Conversión", pct(f.ganados, f.leads)],
                  ["Respuesta", tiempo(f.respuesta)],
                ] as const).map(([k, v]) => (
                  <div key={k}>
                    <dt className={`text-[11px] ${lider ? "text-white/55" : "text-muted"}`}>{k}</dt>
                    <dd className={`font-bold tabular-nums text-sm ${lider ? "text-white" : "text-primary"}`}>{v}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ── Hallazgos ──────────────────────────────────────────────────────────────

/** Frases que salen directo de los datos del periodo. Nada estimado. */
export function hallazgos(m: Metricas): string[] {
  const out: string[] = [];
  const conVolumen = (fs: Fila[]) => fs.filter((f) => f.leads >= 5);
  const mejorConv = (fs: Fila[]) => conVolumen(fs).sort((a, b) => b.ganados / b.leads - a.ganados / a.leads)[0];

  const canal = mejorConv(m.canal);
  if (canal?.ganados) out.push(`${canal.clave} es el canal que mejor convierte: ${pct(canal.ganados, canal.leads)} de sus leads terminan ganados.`);

  const ramoPrima = [...m.ramo].sort((a, b) => b.prima - a.prima)[0];
  if (ramoPrima?.prima) out.push(`${ramoPrima.clave} es el ramo que más prima trajo: ${pesos(ramoPrima.prima)} (${pct(ramoPrima.prima, m.prima)} del total).`);

  const lenta = conVolumen(m.captura).filter((f) => f.respuesta !== null).sort((a, b) => b.respuesta! - a.respuesta!)[0];
  if (lenta && m.respuesta.mediana !== null && lenta.respuesta! > m.respuesta.mediana * 2)
    out.push(`Los leads de "${lenta.clave}" se responden lento: ${tiempo(lenta.respuesta)} de mediana, frente a ${tiempo(m.respuesta.mediana)} en general.`);

  const sinConvertir = conVolumen(m.canal).filter((f) => f.ganados === 0).sort((a, b) => b.leads - a.leads)[0];
  if (sinConvertir) out.push(`${sinConvertir.clave} trajo ${sinConvertir.leads} leads y ninguno se ha ganado todavía.`);

  if (m.abiertosSinContactar) out.push(`${m.abiertosSinContactar} ${m.abiertosSinContactar === 1 ? "lead sigue" : "leads siguen"} sin contactar.`);
  return out.slice(0, 4);
}

export function Hallazgos({ frases }: { frases: string[] }) {
  if (!frases.length) return null;
  return (
    <section className="rounded-2xl border border-accent/40 bg-accent/[0.08] p-5">
      <h2 className="font-bold text-primary flex items-center gap-2 mb-3">
        <Lightbulb className="w-5 h-5 text-accent-dark" aria-hidden="true" /> Lo que dicen los números
      </h2>
      <ul className="grid gap-x-6 gap-y-2 md:grid-cols-2">
        {frases.map((f) => (
          <li key={f} className="flex gap-2.5 text-sm text-primary/85 leading-snug">
            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-accent-dark shrink-0" aria-hidden="true" />
            {f}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── Tabla de desglose ──────────────────────────────────────────────────────

/** Tabla de desglose con barra de volumen y de conversión. */
export function Desglose({ columna, filas, limite = 12 }: { columna: string; filas: Fila[]; limite?: number }) {
  const max = Math.max(1, ...filas.map((f) => f.leads));
  const maxConv = Math.max(0.01, ...filas.map((f) => f.ganados / (f.leads || 1)));
  const visibles = filas.slice(0, limite);
  const resto = filas.slice(limite);
  if (filas.length === 0) return <p className="text-sm text-muted p-5">Sin leads en este periodo.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[640px]">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-[0.08em] text-primary/45 bg-primary/[0.03]">
            <th className="font-bold py-2.5 pl-5 pr-3">{columna}</th>
            <th className="font-bold py-2.5 pr-3 w-[26%]">Leads</th>
            <th className="font-bold py-2.5 pr-3 text-right" title="Contactados sobre el total">Contacto</th>
            <th className="font-bold py-2.5 pr-3 text-right">Ganados</th>
            <th className="font-bold py-2.5 pr-3 w-[16%]" title="Ganados sobre el total">Conversión</th>
            <th className="font-bold py-2.5 pr-3 text-right">Prima</th>
            <th className="font-bold py-2.5 pr-5 text-right" title="Mediana hasta el primer contacto">Respuesta</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-primary/[0.06]">
          {visibles.map((f) => {
            const conv = f.leads ? f.ganados / f.leads : 0;
            return (
              <tr key={f.clave} className="hover:bg-background/50 transition-colors">
                <td className="py-3 pl-5 pr-3 font-semibold text-primary max-w-[14rem] truncate" title={f.clave}>{f.clave}</td>
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-primary/[0.06] overflow-hidden">
                      <div className={`h-full rounded-full ${SERIE_LEADS}`} style={{ width: `${(f.leads / max) * 100}%` }} />
                    </div>
                    <span className="w-7 text-right tabular-nums font-semibold text-primary">{f.leads}</span>
                  </div>
                </td>
                <td className="py-3 pr-3 text-right tabular-nums text-primary/70">{pct(f.contactados, f.leads)}</td>
                <td className="py-3 pr-3 text-right tabular-nums text-primary/70">{f.ganados}</td>
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2">
                    <span className="w-10 text-right tabular-nums font-bold text-primary">{pct(f.ganados, f.leads)}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-primary/[0.06] overflow-hidden" aria-hidden="true">
                      <div className={`h-full rounded-full ${SERIE_GANADOS}`} style={{ width: `${(conv / maxConv) * 100}%` }} />
                    </div>
                  </div>
                </td>
                <td className={`py-3 pr-3 text-right tabular-nums whitespace-nowrap ${f.prima ? "font-semibold text-primary" : "text-primary/30"}`}>{f.prima ? pesos(f.prima) : "–"}</td>
                <td className="py-3 pr-5 text-right tabular-nums text-primary/70 whitespace-nowrap">{tiempo(f.respuesta)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {resto.length > 0 && (
        <p className="text-xs text-muted px-5 py-3">
          Y {resto.length} más con {resto.reduce((s, f) => s + f.leads, 0)} leads.
        </p>
      )}
    </div>
  );
}
