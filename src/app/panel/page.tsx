import { exigirMiembro } from "@/lib/panel/sesion";
import { reintentarPendientes } from "@/lib/avisos/cola";
import { eventosDe, leadsDeCola, leerFiltros } from "@/lib/panel/leads";
import BarraPanel from "@/components/panel/BarraPanel";
import ColaCliente from "@/components/panel/ColaCliente";
import VistaAdmin from "@/components/panel/VistaAdmin";
import { EncabezadoPanel } from "@/components/panel/Encabezado";

// Siempre con datos frescos: es una cola de trabajo.
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PanelInicio({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const miembro = await exigirMiembro();
  reintentarPendientes();
  const sp = await searchParams;

  if (miembro.rol === "admin") {
    return (
      <>
        <BarraPanel miembro={miembro} actual="leads" />
        <EncabezadoPanel titulo="Leads" descripcion="Todo lo que llega por la web: quién lo atiende y qué necesita atención." />
        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <VistaAdmin filtros={leerFiltros(sp)} sp={sp} nombreMiembro={miembro.nombre} />
        </main>
      </>
    );
  }

  // "Todos los leads": el asesor ve los del equipo; solo modifica los suyos.
  const todos = sp.ver === "todos";
  const leads = await leadsDeCola(miembro, todos);
  const lead = typeof sp.lead === "string" && UUID.test(sp.lead) ? sp.lead : "";
  const eventos = await eventosDe(leads.map((l) => l.id));
  return (
    <>
      <BarraPanel miembro={miembro} />
      <main>
        <ColaCliente leads={leads} eventos={eventos} ahora={new Date().toISOString()} esAdmin={false} nombreMiembro={miembro.nombre} miembroId={miembro.id} todos={todos} abrir={lead} />
      </main>
    </>
  );
}
