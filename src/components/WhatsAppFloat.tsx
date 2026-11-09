"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { waLink } from "@/lib/site";
import { PYME_A_SLUG } from "@/data/seo/pymes";

/**
 * Botón flotante de WhatsApp en todo el sitio. En una página de producto abre
 * el chat con el mensaje de ese ramo. El evento Contact lo registra el
 * listener global de <Tracking />.
 */
export default function WhatsAppFloat() {
  const pathname = usePathname() || "/";
  const [hovered, setHovered] = useState(false);
  // En celular el botón tapaba campos y botones de los formularios: se
  // esconde mientras la persona escribe y cuando un formulario ocupa la parte
  // de abajo de la pantalla (los formularios ya tienen su propio botón).
  const [escribiendo, setEscribiendo] = useState(false);
  const [formAbajo, setFormAbajo] = useState(false);

  useEffect(() => {
    const esCampo = (t: EventTarget | null) =>
      t instanceof HTMLElement && t.matches("input, textarea, select, [contenteditable=true]");
    const entra = (e: FocusEvent) => esCampo(e.target) && setEscribiendo(true);
    const sale = (e: FocusEvent) => esCampo(e.target) && setEscribiendo(false);
    document.addEventListener("focusin", entra);
    document.addEventListener("focusout", sale);
    return () => {
      document.removeEventListener("focusin", entra);
      document.removeEventListener("focusout", sale);
    };
  }, []);

  useEffect(() => {
    const movil = window.matchMedia("(max-width: 767px)");
    const visibles = new Set<Element>();
    // Solo cuenta la franja inferior de la pantalla, donde vive el botón.
    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) visibles.add(e.target);
          else visibles.delete(e.target);
        }
        setFormAbajo(movil.matches && visibles.size > 0);
      },
      { rootMargin: "-65% 0px 0px 0px" }
    );
    const observar = () => document.querySelectorAll("form").forEach((f) => obs.observe(f));
    observar();
    // Formularios que aparecen después (pasos del cotizador, modales).
    const mo = new MutationObserver(observar);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      obs.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  // /gracias ya tiene su propio botón con el resumen del lead.
  // Las landings de anuncios (/l/*) tienen su propia barra con el mensaje de la landing.
  if (pathname.startsWith("/gracias") || pathname.startsWith("/l/") || pathname.startsWith("/panel")) return null;

  // /seguros/<slug> y /pymes/<poliza> (que se traduce al slug de seguros.ts).
  const [, seccion, slug] = pathname.match(/^\/(seguros|pymes)\/([^/]+)/) ?? [];
  const ramo = seccion === "pymes" ? PYME_A_SLUG[slug] : slug;

  return (
    <div
      className={`fixed bottom-4 right-3 md:bottom-6 md:right-6 z-40 flex items-center gap-3 transition-all duration-200 pb-[env(safe-area-inset-bottom)] ${
        escribiendo || formAbajo ? "opacity-0 translate-y-4 pointer-events-none" : "opacity-100"
      }`}
      aria-hidden={escribiendo || formAbajo ? true : undefined}
    >
      {/* Tooltip */}
      <div
        className={`bg-white text-primary text-sm font-medium px-4 py-2 rounded-lg shadow-lg transition-all duration-300 whitespace-nowrap ${
          hovered
            ? "opacity-100 translate-x-0"
            : "opacity-0 translate-x-2 pointer-events-none"
        }`}
      >
        ¿Tienes dudas? Escríbenos
      </div>

      {/* Button */}
      <a
        href={waLink({ ramo })}
        target="_blank"
        rel="noopener noreferrer"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        tabIndex={escribiendo || formAbajo ? -1 : undefined}
        className="w-12 h-12 md:w-14 md:h-14 bg-white rounded-full flex items-center justify-center shadow-lg shadow-black/15 hover:shadow-xl hover:shadow-black/20 transition-all duration-200 hover:scale-110"
        aria-label="Cotizar por WhatsApp"
      >
        <MessageCircle className="w-5 h-5 md:w-6 md:h-6 text-green-500" />
      </a>
    </div>
  );
}
