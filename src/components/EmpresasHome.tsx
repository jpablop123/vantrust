"use client";

import Link from "next/link";
import { ArrowRight, Briefcase, FileCheck2, ShieldAlert, Truck, Building2 } from "lucide-react";

// Bloque "Seguros para empresas" del home: la portada hablaba solo a personas
// y las pólizas de empresa son las que más pesan en el negocio.
const POLIZAS = [
  {
    icono: FileCheck2,
    titulo: "Pólizas de cumplimiento",
    texto: "Para licitaciones y contratos con entidades públicas o privadas: seriedad, anticipo, cumplimiento, salarios y estabilidad.",
    href: "/pymes/polizas-de-cumplimiento",
  },
  {
    icono: ShieldAlert,
    titulo: "Responsabilidad civil",
    texto: "Cubre los daños que tu negocio cause a clientes, visitantes o vecinos, según la póliza.",
    href: "/pymes/responsabilidad-civil",
  },
  {
    icono: Truck,
    titulo: "Transporte de mercancías",
    texto: "Protege la carga en carretera, desde que sale de tu bodega hasta que llega a su destino.",
    href: "/pymes/transporte-de-mercancias",
  },
  {
    icono: Building2,
    titulo: "Todo riesgo para tu negocio",
    texto: "Local, maquinaria, equipos e inventario ante incendio, robo, daños por agua y más.",
    href: "/pymes/todo-riesgo-pyme",
  },
];

const OTROS = [
  { texto: "Flotas de vehículos", href: "/seguros/flotas" },
  { texto: "Vida grupo para empleados", href: "/seguros/vida-grupo" },
  { texto: "Manejo global", href: "/seguros/manejo-global" },
  { texto: "Directivos (D&O)", href: "/seguros/d-and-o" },
  { texto: "Copropiedades", href: "/seguros/copropiedades" },
];

export default function EmpresasHome() {
  const cotizar = () => {
    window.dispatchEvent(new CustomEvent("vt-ramo", { detail: "pyme" }));
    document.getElementById("cotizar")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section id="empresas" aria-labelledby="empresas-titulo" className="relative py-24 bg-primary overflow-hidden">
      <div className="absolute inset-0 bg-grid opacity-40" aria-hidden="true" />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-[0.85fr_1.15fr] gap-12 lg:gap-16 items-start">
          <div className="lg:sticky lg:top-28">
            <span className="inline-flex items-center gap-2 text-accent text-xs font-bold uppercase tracking-[0.16em]">
              <Briefcase className="w-4 h-4" aria-hidden="true" /> Para empresas y pymes
            </span>
            <h2 id="empresas-titulo" className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight mt-3">
              Seguros para{" "}
              <span className="text-gold-gradient italic">empresas</span>
            </h2>
            <p className="text-white/60 text-lg leading-relaxed mt-5 max-w-lg">
              Si tienes un negocio, un contrato por firmar o mercancía en la carretera, un asesor
              revisa qué te piden y compara las opciones de varias aseguradoras por ti.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={cotizar}
                className="inline-flex items-center gap-2 bg-accent hover:bg-accent-light text-primary font-bold px-7 py-3.5 rounded-full transition-colors"
              >
                Cotizar para mi empresa
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <Link
                href="/pymes"
                className="inline-flex items-center gap-2 border-2 border-white/20 hover:border-accent hover:text-accent text-white font-semibold px-7 py-3.5 rounded-full transition-colors"
              >
                Ver todas las pólizas
              </Link>
            </div>
          </div>

          <div>
            <ul className="grid sm:grid-cols-2 gap-4">
              {POLIZAS.map(({ icono: Icono, titulo, texto, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="group flex flex-col h-full rounded-2xl bg-white/[0.06] ring-1 ring-white/10 hover:ring-accent/50 hover:bg-white/[0.09] p-6 transition-all"
                  >
                    <span className="w-11 h-11 rounded-xl bg-accent/15 text-accent flex items-center justify-center">
                      <Icono className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="mt-4 text-lg font-bold text-white">{titulo}</span>
                    <span className="mt-1.5 text-sm text-white/55 leading-relaxed flex-1">{texto}</span>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
                      Ver detalles
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-sm text-white/45 mr-1">También:</span>
              {OTROS.map((o) => (
                <Link
                  key={o.href}
                  href={o.href}
                  className="text-sm text-white/75 hover:text-primary hover:bg-accent border border-white/15 hover:border-accent rounded-full px-3.5 py-1.5 transition-colors"
                >
                  {o.texto}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
