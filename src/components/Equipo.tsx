"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Mail, MapPin, ShieldCheck, Scale } from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { EQUIPO } from "@/data/equipo";
import { INSURERS, SITE, waLink } from "@/lib/site";

// Prueba de confianza: caras reales + hechos verificables + una acción.
// Izquierda, el mensaje y el CTA; derecha, el equipo en retratos de arco
// (mismo fondo, misma altura de cabeza). Nada inventado: los tres datos de
// confianza salen de SITE e INSURERS.

const PRUEBAS = [
  {
    icon: MapPin,
    titulo: "Oficina física en Barranquilla",
    texto: `${SITE.address}. ${SITE.hours}.`,
  },
  {
    icon: ShieldCheck,
    titulo: "Intermediario de seguros autorizado",
    texto: "Inscritos en el RUI ante la Superintendencia Financiera.",
  },
  {
    icon: Scale,
    titulo: `${INSURERS.length} aseguradoras para comparar`,
    texto: "No trabajamos para una sola compañía: trabajamos para ti.",
  },
];

function Escudo() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 240"
      className="absolute left-1/2 top-[5%] -translate-x-1/2 w-[80%] transition-transform duration-500 group-hover:scale-110"
    >
      <defs>
        <linearGradient id="escudo-oro" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#D4B97A" />
          <stop offset="0.5" stopColor="#BFA15C" />
          <stop offset="1" stopColor="#9E8240" />
        </linearGradient>
      </defs>
      <path
        d="M100 6 186 38v70c0 58-36 104-86 126C50 212 14 166 14 108V38Z"
        fill="url(#escudo-oro)"
        fillOpacity="0.14"
        stroke="url(#escudo-oro)"
        strokeWidth="4"
      />
      <path
        d="M100 26 166 51v57c0 46-27 83-66 102-39-19-66-56-66-102V51Z"
        fill="none"
        stroke="url(#escudo-oro)"
        strokeOpacity="0.4"
        strokeWidth="2"
      />
    </svg>
  );
}

const WA_EQUIPO = "Hola, quiero hablar con un asesor de Vantrust.";

export default function Equipo() {
  return (
    <section id="equipo" className="relative overflow-hidden bg-surface py-24 lg:py-28">
      <div className="absolute -right-40 top-10 w-[42rem] h-[42rem] rounded-full bg-[radial-gradient(circle,rgba(191,161,92,0.14),transparent_65%)]" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-[0.85fr_1.15fr] gap-14 lg:gap-20 items-center">
        {/* Mensaje + pruebas + CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <span className="inline-flex items-center gap-2 bg-accent/10 border border-accent/20 text-accent-dark px-4 py-1.5 rounded-full text-sm font-semibold mb-5">
            <span className="w-1.5 h-1.5 bg-accent rounded-full" />
            Nuestro equipo
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-primary tracking-tight leading-[1.08]">
            Detrás de tu póliza hay{" "}
            <span className="text-gold-gradient italic">personas, no un call center</span>
          </h2>
          <p className="text-muted text-lg leading-relaxed mt-5 max-w-lg">
            Cuando escribes a Vantrust te responde alguien de este equipo, que
            conoce tu caso y te acompaña también cuando necesitas reclamar.
          </p>

          <ul className="mt-8 space-y-5">
            {PRUEBAS.map(({ icon: Icon, titulo, texto }) => (
              <li key={titulo} className="flex gap-4">
                <span className="w-11 h-11 shrink-0 rounded-xl bg-primary text-accent flex items-center justify-center shadow-md shadow-primary/20">
                  <Icon className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-bold text-primary">{titulo}</p>
                  <p className="text-muted text-sm leading-relaxed">{texto}</p>
                </div>
              </li>
            ))}
          </ul>

          <a
            href={waLink({ mensaje: WA_EQUIPO })}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-10 hidden lg:inline-flex items-center justify-center gap-2.5 bg-green-600 hover:bg-green-500 text-white font-bold px-8 py-4 rounded-full text-lg shadow-lg shadow-green-600/25 transition-all duration-200 hover:scale-105"
          >
            <WhatsAppIcon className="w-5 h-5" />
            Habla con el equipo
          </a>
        </motion.div>

        {/* Retratos */}
        <div className="w-full max-w-[560px] mx-auto lg:mr-0">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 sm:gap-y-8">
            {EQUIPO.map((a, i) => (
              <motion.li
                key={a.slug}
                className="group text-center"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.55, delay: i * 0.1, ease: "easeOut" }}
              >
                {/* Tarjeta: el fondo empieza más abajo y la persona sale por encima */}
                <div className="relative flex flex-col h-full transition-transform duration-300 group-hover:-translate-y-1.5">
                  <div className="absolute inset-x-0 bottom-0 top-[15%] rounded-[1.75rem] bg-primary overflow-hidden shadow-xl shadow-primary/25 ring-1 ring-accent/40 transition-all duration-300 group-hover:shadow-2xl group-hover:shadow-accent/25 group-hover:ring-accent">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(191,161,92,0.35),transparent_60%)]" />
                    <div className="absolute inset-0 bg-grid opacity-50" />
                    <Escudo />
                  </div>

                  <div className="relative z-10 aspect-[4/5] overflow-hidden">
                    <Image
                      src={a.foto}
                      alt={`${a.nombre}, ${a.cargo} de Vantrust`}
                      sizes="(min-width: 1024px) 280px, 50vw"
                      className="absolute inset-0 w-full h-full object-cover object-top origin-bottom transition-transform duration-500 group-hover:scale-[1.05]"
                    />
                  </div>

                  {/* Placa con nombre, cargo y correo */}
                  <div className="relative z-10 flex-1 flex flex-col items-center -mt-20 sm:-mt-24 rounded-b-[1.75rem] bg-gradient-to-t from-primary from-55% to-transparent px-3 sm:px-5 pt-12 sm:pt-16 pb-4 sm:pb-5">
                    <div className="flex flex-col justify-end min-h-[3.6rem] sm:min-h-[4.4rem]">
                      <p className="text-white font-black text-base sm:text-xl leading-tight tracking-tight">
                        {a.nombre}
                      </p>
                      <p className="mt-1 text-accent text-[10px] sm:text-[11px] font-bold uppercase tracking-widest">
                        {a.cargo}
                      </p>
                    </div>
                    <a
                      href={`mailto:${a.email}`}
                      aria-label={`Escribir a ${a.nombre} por correo`}
                      className="mt-3 inline-flex max-w-full items-center gap-1.5 text-white/50 hover:text-accent text-xs sm:text-[13px] transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">Escribir</span>
                      <span className="hidden sm:inline truncate">{a.email}</span>
                    </a>
                  </div>
                </div>
              </motion.li>
            ))}
          </ul>

          {/* En celular el CTA va después de ver las caras */}
          <a
            href={waLink({ mensaje: WA_EQUIPO })}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-10 lg:hidden flex w-full items-center justify-center gap-2.5 bg-green-600 hover:bg-green-500 text-white font-bold px-8 py-4 rounded-full text-lg shadow-lg shadow-green-600/25 transition-colors"
          >
            <WhatsAppIcon className="w-5 h-5" />
            Habla con el equipo
          </a>
        </div>
      </div>
    </section>
  );
}
