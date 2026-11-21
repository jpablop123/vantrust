import { BellOff, Inbox, RefreshCw, Users } from "lucide-react";
import { exigirMiembro } from "@/lib/panel/sesion";
import { cargaEquipo, equipo } from "@/lib/panel/leads";
import BarraPanel from "@/components/panel/BarraPanel";
import EquipoCliente from "@/components/panel/EquipoCliente";

export const dynamic = "force-dynamic";

export default async function EquipoPage() {
  const yo = await exigirMiembro("admin");
  const [miembros, carga] = await Promise.all([equipo(), cargaEquipo()]);
  const conAcceso = miembros.filter((m) => m.acceso);
  const enRotacion = miembros.filter((m) => m.rol === "asesor" && m.activo && m.acceso).length;
  const abiertos = carga.reduce((n, c) => n + c.abiertos, 0);
  const sinAsignar = carga.find((c) => c.id === "sin")?.abiertos ?? 0;
  const sinTelegram = conAcceso.filter((m) => !m.telegram_chat_id).length;

  const resumen = [
    { icono: Users, valor: conAcceso.length, texto: "con acceso al panel", nota: `${miembros.length - conAcceso.length} sin acceso` },
    { icono: RefreshCw, valor: enRotacion, texto: enRotacion === 1 ? "asesor recibe leads" : "asesores reciben leads", nota: "se reparten con equilibrio" },
    { icono: Inbox, valor: abiertos, texto: "leads abiertos", nota: sinAsignar ? `${sinAsignar} sin asignar` : "todos tienen asesor" },
    { icono: BellOff, valor: sinTelegram, texto: "sin Telegram", nota: sinTelegram ? "no reciben avisos" : "todos reciben avisos" },
  ];

  return (
    <>
      <BarraPanel miembro={yo} actual="equipo" />
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-primary">Equipo</h1>
          <p className="text-slate-600 mt-1.5 text-[15px] leading-relaxed max-w-2xl">
            Quién entra al panel y quién recibe leads. Los leads nuevos se reparten con equilibrio entre los asesores en rotación: le toca al que menos lleva hoy. Si el cliente ya había escrito, vuelve a su mismo asesor.
          </p>
          <ul className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {resumen.map(({ icono: Icono, valor, texto, nota }) => (
              <li key={texto} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="flex items-center gap-1.5 text-sm font-medium text-slate-600">
                  <Icono className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="block first-letter:uppercase">{texto}</span>
                </p>
                <p className="mt-1.5 text-2xl sm:text-[28px] font-bold tabular-nums tracking-tight text-primary">{valor}</p>
                <p className="text-sm text-slate-600 mt-0.5">{nota}</p>
              </li>
            ))}
          </ul>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <EquipoCliente miembros={miembros} yo={yo.id} carga={Object.fromEntries(carga.map((c) => [c.id, c]))} />
      </main>
    </>
  );
}
