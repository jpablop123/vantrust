import Image from "next/image";
import Link from "next/link";
import { BarChart3, CalendarClock, Inbox, LogOut, MessageCircle, Percent, Users, type LucideIcon } from "lucide-react";
import logoWhite from "../../../public/vantrust-logo-white.png";
import { cerrarSesion } from "@/app/panel/acciones";
import type { Miembro } from "@/lib/panel/sesion";
import AvatarAsesor from "@/components/panel/AvatarAsesor";

type Seccion = "leads" | "whatsapp" | "equipo" | "metricas" | "comisiones" | "renovaciones";

interface Item {
  k: Seccion;
  href: string;
  texto: string;
  /** Nombre corto para la barra inferior del celular. */
  corto: string;
  icono: LucideIcon;
  grupo: "Comercial" | "Gestión";
}

const ADMIN: Item[] = [
  { k: "leads", href: "/panel", texto: "Leads", corto: "Leads", icono: Inbox, grupo: "Comercial" },
  { k: "whatsapp", href: "/panel/whatsapp", texto: "WhatsApp", corto: "WhatsApp", icono: MessageCircle, grupo: "Comercial" },
  { k: "renovaciones", href: "/panel/renovaciones", texto: "Renovaciones", corto: "Renovar", icono: CalendarClock, grupo: "Comercial" },
  { k: "metricas", href: "/panel/metricas", texto: "Métricas", corto: "Métricas", icono: BarChart3, grupo: "Comercial" },
  { k: "equipo", href: "/panel/equipo", texto: "Equipo", corto: "Equipo", icono: Users, grupo: "Gestión" },
  { k: "comisiones", href: "/panel/comisiones", texto: "Comisiones", corto: "Comisión", icono: Percent, grupo: "Gestión" },
];

const ASESOR: Item[] = [
  { k: "leads", href: "/panel", texto: "Mi bandeja", corto: "Bandeja", icono: Inbox, grupo: "Comercial" },
  { k: "whatsapp", href: "/panel/whatsapp", texto: "WhatsApp", corto: "WhatsApp", icono: MessageCircle, grupo: "Comercial" },
];

/**
 * Navegación del panel: menú lateral fijo en computador; en celular, barra
 * superior y pestañas abajo (solo admin: el asesor tiene una sola sección).
 * El layout del panel deja el espacio cuando ve el menú (data-sidebar).
 */
export default function BarraPanel({ miembro, actual = "leads" }: { miembro: Miembro; actual?: Seccion }) {
  const admin = miembro.rol === "admin";
  const items = admin ? ADMIN : ASESOR;
  const grupos = [...new Set(items.map((i) => i.grupo))];
  const rol = admin ? "Administrador" : "Asesor";
  const avatar = (clase: string) => (
    <AvatarAsesor
      nombre={miembro.nombre}
      email={miembro.email}
      id={miembro.id}
      className={clase}
      colorSinFoto={admin ? "bg-white/10 text-accent" : undefined}
    />
  );
  const salir = (clase: string) => (
    <form action={cerrarSesion}>
      <button type="submit" aria-label="Salir" title="Salir" className={clase}>
        <LogOut className="w-4 h-4" />
      </button>
    </form>
  );

  return (
    <>
      {/* Computador: menú lateral */}
      <aside data-sidebar className="hidden lg:flex fixed inset-y-0 left-0 z-30 w-64 flex-col bg-primary text-white">
        <Link href="/panel" className="flex items-center gap-3 px-6 h-16 shrink-0 border-b border-white/[0.08]">
          <Image src={logoWhite} alt="Vantrust" className="h-7 w-auto" priority />
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40">Panel</span>
        </Link>

        <nav aria-label="Secciones del panel" className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {grupos.map((g) => (
            <div key={g}>
              {admin && <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/35">{g}</p>}
              <ul className="space-y-0.5">
                {items
                  .filter((i) => i.grupo === g)
                  .map(({ k, href, texto, icono: Icono }) => {
                    const activo = actual === k;
                    return (
                      <li key={k}>
                        <Link
                          href={href}
                          aria-current={activo ? "page" : undefined}
                          className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                            activo ? "bg-white/[0.09] text-white" : "text-white/60 hover:text-white hover:bg-white/[0.05]"
                          }`}
                        >
                          {activo && <span aria-hidden="true" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-accent" />}
                          <Icono className={`w-[18px] h-[18px] ${activo ? "text-accent" : ""}`} aria-hidden="true" />
                          {texto}
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/[0.08] p-3">
          <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 bg-white/[0.04]">
            {avatar("w-9 h-9 text-xs ring-white/15")}
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-sm font-semibold truncate">{miembro.nombre}</p>
              <p className="text-[11px] text-white/45">{rol}</p>
            </div>
            {salir("w-8 h-8 rounded-lg text-white/50 hover:text-accent hover:bg-white/[0.06] flex items-center justify-center transition-colors")}
          </div>
        </div>
      </aside>

      {/* Celular y tablet: barra superior */}
      <header className="lg:hidden sticky top-0 z-30 bg-primary text-white">
        <div className="h-14 px-4 flex items-center justify-between gap-3">
          <Link href="/panel" className="flex items-center gap-2.5">
            <Image src={logoWhite} alt="Vantrust" className="h-6 w-auto" priority />
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40">Panel</span>
          </Link>
          <div className="flex items-center gap-2.5">
            {avatar("w-8 h-8 text-[11px] ring-white/15")}
            {salir("w-8 h-8 rounded-full border border-white/15 text-white/70 hover:text-accent hover:border-accent flex items-center justify-center transition-colors")}
          </div>
        </div>
      </header>

      {/* Celular y tablet: pestañas abajo */}
      {items.length > 1 && (
        <nav
          data-tabbar
          aria-label="Secciones del panel"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
            {items.map(({ k, href, corto, icono: Icono }) => {
              const activo = actual === k;
              return (
                <li key={k}>
                  <Link
                    href={href}
                    aria-current={activo ? "page" : undefined}
                    className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${activo ? "text-primary" : "text-slate-400"}`}
                  >
                    <Icono className={`w-5 h-5 ${activo ? "text-accent-dark" : ""}`} aria-hidden="true" />
                    {corto}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </>
  );
}
