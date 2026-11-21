"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Mail, MapPin, ShieldCheck, Scale } from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { EQUIPO } from "@/data/equipo";
import { INSURERS, SITE, waLink } from "@/lib/site";

// Prueba de confianza: caras reales + qué hace cada uno por el cliente +
// hechos verificables. Nada inventado: los datos salen de EQUIPO, SITE e
// INSURERS.
//
// Las fotos vienen de recortes distintos (una hasta los hombros, otra en arco,
// otra a la cintura). Por eso se muestran de hombros para arriba, con zoom, y
// la parte de abajo se funde con la tarjeta: así las cuatro se ven iguales.

const PRUEBAS = [
  {
    icon: MapPin,
    titulo: "Oficina física en Barranquilla",
    texto: `${SITE.address}. ${SITE.hours}.`,
  },
  {
    icon: ShieldCheck,
    titulo: "Intermediario autorizado",
    texto: "Inscritos en el RUI ante la Superintendencia Financiera.",
  },
  {
    icon: Scale,
    titulo: `${INSURERS.length} aseguradoras para comparar`,
    texto: "No trabajamos para una sola compañía: trabajamos para ti.",
  },
];

const WA_EQUIPO = "Hola, quiero hablar con un asesor de Vantrust.";

function BotonWhatsApp({ className = "" }: { className?: string }) {
  return (
    <a
      href={waLink({ mensaje: WA_EQUIPO })}
      target="_blank"
      rel="noopener noreferrer"
      className={`items-center justify-center gap-2.5 bg-green-600 hover:bg-green-500 text-white font-bold px-7 py-4 rounded-full text-base shadow-lg shadow-green-600/25 transition-all duration-200 hover:-translate-y-0.5 ${className}`}
    >
      <WhatsAppIcon className="w-5 h-5" />
      Habla con el equipo
    </a>
  );
}

export default function Equipo() {
  return (
    <section id="equipo" className="relative overflow-hidden bg-surface py-24 lg:py-28">
      <div aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 top-40 w-[70rem] h-[36rem] rounded-full bg-[radial-gradient(ellipse,rgba(191,161,92,0.13),transparent_65%)]" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Encabezado: mensaje a la izquierda, acción a la derecha */}
        <motion.div
          className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <div className="max-w-4xl">
            <span className="inline-flex items-center gap-2 bg-accent/10 border border-accent/20 text-accent-dark px-4 py-1.5 rounded-full text-sm font-semibold mb-5">
              <span className="w-1.5 h-1.5 bg-accent rounded-full" />
              Nuestro equipo
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-primary tracking-tight leading-[1.08]">
              Tu seguro tiene{" "}
              <span className="text-gold-gradient italic">nombre y apellido</span>
            </h2>
            <p className="text-muted text-lg leading-relaxed mt-5 max-w-2xl">
              Sin call center ni respuestas automáticas. Estas son las personas que te cotizan, tramitan tu
              póliza y te acompañan cuando necesitas reclamar.
            </p>
          </div>
          <BotonWhatsApp className="hidden lg:inline-flex shrink-0" />
        </motion.div>

        {/* Retratos */}
        <ul className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
          {EQUIPO.map((a, i) => (
            <motion.li
              key={a.slug}
              className="group"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.55, delay: i * 0.1, ease: "easeOut" }}
            >
              <article className="relative h-full flex flex-col overflow-hidden rounded-[1.5rem] sm:rounded-[1.75rem] bg-primary shadow-xl shadow-primary/20 ring-1 ring-white/10 transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-2xl group-hover:shadow-primary/30 group-hover:ring-accent/60">
                {/* Foto: fondo con brillo dorado detrás de la cabeza */}
                <div className="relative aspect-[4/5] overflow-hidden bg-[radial-gradient(circle_at_50%_32%,#1d5a96_0%,#0b3a6a_45%,#002a54_100%)]">
                  <div aria-hidden="true" className="absolute left-1/2 top-[2%] -translate-x-1/2 w-[78%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(212,185,122,0.38),transparent_68%)]" />
                  <div aria-hidden="true" className="absolute inset-0 bg-grid opacity-30" />
                  <Image
                    src={a.foto}
                    alt={`${a.nombre}, ${a.cargo} de Vantrust`}
                    sizes="(min-width: 1024px) 300px, 50vw"
                    className="absolute inset-0 w-full h-full object-cover object-top scale-[1.2] origin-top -translate-y-[9%] transition-transform duration-500 group-hover:scale-[1.26]"
                  />
                  {/* Funde el borde inferior de cada recorte con la tarjeta */}
                  <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-primary via-primary/85 to-transparent" />
                </div>

                {/* Placa: altura fija por línea para que todo quede alineado */}
                <div className="relative -mt-14 sm:-mt-16 flex-1 flex flex-col px-3 sm:px-5 pb-4 sm:pb-5">
                  <span aria-hidden="true" className="block w-8 h-0.5 rounded-full bg-gradient-to-r from-accent-dark via-accent-light to-accent-dark mb-2.5" />
                  <h3 className="text-white font-bold text-[15px] sm:text-xl leading-tight tracking-tight sm:min-h-[1.5rem] lg:min-h-[3rem] xl:min-h-0">
                    {a.nombre}
                  </h3>
                  <p className="mt-1 text-accent text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] leading-snug">
                    {a.cargo}
                  </p>
                  <p className="hidden sm:block mt-3 text-white/65 text-sm leading-snug">{a.paraTi}</p>
                  <a
                    href={`mailto:${a.email}`}
                    aria-label={`Escribir a ${a.nombre} por correo`}
                    className="mt-auto pt-3 sm:pt-4 inline-flex items-center gap-1.5 text-white/45 hover:text-accent text-xs sm:text-[13px] transition-colors min-w-0"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="sm:hidden">Escribir</span>
                    <span className="hidden sm:inline truncate">{a.email}</span>
                  </a>
                </div>
              </article>
            </motion.li>
          ))}
        </ul>

        {/* Hechos que se pueden verificar */}
        <motion.ul
          className="mt-8 sm:mt-10 grid md:grid-cols-3 rounded-2xl bg-white border border-primary/[0.08] shadow-sm divide-y md:divide-y-0 md:divide-x divide-primary/[0.08]"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          {PRUEBAS.map(({ icon: Icon, titulo, texto }) => (
            <li key={titulo} className="flex gap-4 p-5 sm:p-6">
              <span className="w-11 h-11 shrink-0 rounded-xl bg-primary text-accent flex items-center justify-center shadow-md shadow-primary/20">
                <Icon className="w-5 h-5" />
              </span>
              <div>
                <p className="font-bold text-primary">{titulo}</p>
                <p className="text-muted text-sm leading-relaxed">{texto}</p>
              </div>
            </li>
          ))}
        </motion.ul>

        {/* En celular la acción va después de ver las caras */}
        <BotonWhatsApp className="mt-8 flex lg:hidden w-full" />
      </div>
    </section>
  );
}
