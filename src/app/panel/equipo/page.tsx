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
    { icono: RefreshCw, valor: enRotacion, texto: enRotacion === 1 ? "asesor recibe leads" : "asesores reciben leads", nota: "se reparten por turnos" },
    { icono: Inbox, valor: abiertos, texto: "leads abiertos", nota: sinAsignar ? `${sinAsignar} sin asignar` : "todos tienen asesor" },
    { icono: BellOff, valor: sinTelegram, texto: "sin Telegram", nota: sinTelegram ? "no reciben avisos" : "todos reciben avisos" },
  ];

  return (
    <>
      <BarraPanel miembro={yo} actual="equipo" />
      <header className="bg-primary bg-grid text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Panel comercial</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mt-1">Equipo</h1>
          <p className="text-white/55 mt-1.5 text-sm max-w-2xl">
            Quién entra al panel y quién recibe leads. Los leads nuevos se reparten por turnos entre los asesores en rotación.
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
        <EquipoCliente miembros={miembros} yo={yo.id} carga={Object.fromEntries(carga.map((c) => [c.id, c]))} />
      </main>
    </>
  );
}
