import type { Metadata } from "next";
import HojaContactoProvider from "@/components/panel/HojaContacto";

// El panel es privado: fuera de buscadores.
export const metadata: Metadata = {
  title: "Panel | Vantrust",
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    // Fondo neutro de aplicación. Con el menú lateral (data-sidebar) el
    // contenido se corre a la derecha; con las pestañas de abajo (celular),
    // deja espacio al final.
    <div className="min-h-screen bg-slate-50 text-primary lg:has-[>[data-sidebar]]:pl-64 max-lg:has-[>[data-tabbar]]:pb-20">
      <HojaContactoProvider>{children}</HojaContactoProvider>
    </div>
  );
}
