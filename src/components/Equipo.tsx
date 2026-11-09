"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import {
  Mail,
  Umbrella,
  Car,
  HeartPulse,
  Briefcase,
  Home,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { EQUIPO, type IconoSeguro } from "@/data/equipo";

// Prueba de confianza: el equipo como "escuadrón de protección". Cada persona
// sale de su tarjeta delante de un escudo (protección) y lleva el ícono de un
// seguro. Nada de cifras: el superpoder es una línea sobre lo que hace.

const ICONOS: Record<IconoSeguro, LucideIcon> = {
  paraguas: Umbrella,
  carro: Car,
  salud: HeartPulse,
  empresa: Briefcase,
};

// Íconos de seguros flotando en el fondo de la sección.
const FONDO: { Icon: LucideIcon; className: string; dur: number }[] = [
  { Icon: Car, className: "top-16 left-[6%] w-14 h-14 rotate-[-12deg]", dur: 6 },
  { Icon: Home, className: "top-40 right-[8%] w-16 h-16 rotate-12", dur: 7 },
  { Icon: HeartPulse, className: "bottom-24 left-[10%] w-12 h-12", dur: 5.5 },
  { Icon: Umbrella, className: "bottom-16 right-[14%] w-14 h-14 -rotate-6", dur: 6.5 },
  { Icon: ShieldCheck, className: "top-[45%] left-[2%] w-10 h-10", dur: 8 },
];

function Escudo() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 240"
      className="absolute left-1/2 top-[6%] -translate-x-1/2 w-[82%] transition-all duration-500 group-hover:scale-110 group-hover:drop-shadow-[0_0_30px_rgba(191,161,92,0.55)]"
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
        fillOpacity="0.16"
        stroke="url(#escudo-oro)"
        strokeWidth="4"
      />
      <path
        d="M100 26 166 51v57c0 46-27 83-66 102-39-19-66-56-66-102V51Z"
        fill="none"
        stroke="url(#escudo-oro)"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
    </svg>
  );
}

export default function Equipo() {
  return (
    <section id="equipo" className="relative overflow-hidden bg-surface py-24">
      {FONDO.map(({ Icon, className, dur }, i) => (
        <motion.div
          key={i}
          aria-hidden="true"
          className={`absolute hidden sm:block text-accent/25 ${className}`}
          animate={{ y: [0, -14, 0] }}
          transition={{ duration: dur, repeat: Infinity, ease: "easeInOut" }}
        >
          <Icon className="w-full h-full" strokeWidth={1.5} />
        </motion.div>
      ))}

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="text-center max-w-3xl mx-auto mb-16 sm:mb-20"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <span className="inline-flex items-center gap-2 bg-primary text-accent px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-[0.18em] mb-6 shadow-lg shadow-primary/20">
            <ShieldCheck className="w-4 h-4" />
            Tu escuadrón de protección
          </span>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-primary tracking-tight leading-[1.02]">
            Ellos te cubren{" "}
            <span className="text-gold-gradient italic">las espaldas</span>
          </h2>
          <p className="text-muted text-lg mt-5">
            Sin call center ni bots: personas reales que conocen tu póliza y te
            acompañan de principio a fin, desde nuestra oficina en Barranquilla.
          </p>
        </motion.div>

        <ul className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-8 sm:gap-x-6">
          {EQUIPO.map((a, i) => {
            const Icono = ICONOS[a.icono];
            return (
              <motion.li
                key={a.slug}
                className="group relative flex flex-col"
                initial={{ opacity: 0, y: 50, scale: 0.94 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ type: "spring", stiffness: 110, damping: 15, delay: i * 0.12 }}
              >
                {/* Fondo de la tarjeta: empieza más abajo para que la persona sobresalga */}
                <div className="absolute inset-x-0 bottom-0 top-[17%] rounded-[2rem] bg-primary overflow-hidden shadow-2xl shadow-primary/30 ring-1 ring-accent/30 transition-shadow duration-300 group-hover:shadow-accent/30">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(191,161,92,0.35),transparent_60%)]" />
                  <div className="absolute inset-0 bg-grid opacity-60" />
                  <Escudo />
                </div>

                {/* Ícono del seguro, tipo sticker */}
                <span className="absolute z-30 right-2 sm:right-4 top-[19%] w-9 h-9 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-accent-light via-accent to-accent-dark text-primary flex items-center justify-center shadow-lg shadow-black/30 rotate-12 transition-transform duration-300 group-hover:rotate-[-8deg] group-hover:scale-110">
                  <Icono className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2.2} />
                </span>

                {/* La persona: sale por encima de la tarjeta */}
                <div className="relative z-20 aspect-[4/5] overflow-hidden rounded-b-none">
                  <Image
                    src={a.foto}
                    alt={`${a.nombre}, ${a.cargo} de Vantrust`}
                    sizes="(min-width: 1024px) 300px, 50vw"
                    className="absolute inset-0 w-full h-full object-cover origin-bottom transition-transform duration-500 group-hover:scale-[1.06]"
                  />
                </div>

                {/* Placa */}
                <div className="relative z-20 flex-1 flex flex-col items-center -mt-28 sm:-mt-32 rounded-b-[2rem] bg-gradient-to-t from-primary from-55% to-transparent px-3 sm:px-5 pt-20 sm:pt-24 pb-5 sm:pb-6 text-center">
                  {/* Alto fijo (2 líneas de nombre + 2 de cargo) para que todas las
                      tarjetas queden alineadas aunque un nombre sea más largo. */}
                  <div className="flex flex-col justify-end min-h-[4.6rem] sm:min-h-[5.6rem]">
                    <p className="text-white font-black text-base sm:text-2xl leading-tight tracking-tight">
                      {a.nombre}
                    </p>
                    <p className="text-accent text-[10px] sm:text-xs font-bold uppercase tracking-widest mt-1.5">
                      {a.cargo}
                    </p>
                  </div>
                  <p className="flex-1 mt-3 sm:mt-4 w-full flex items-start gap-1.5 text-left rounded-2xl bg-white/[0.07] border border-white/10 px-3 py-2 text-white/80 text-[11px] sm:text-sm leading-snug">
                    <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent shrink-0 mt-px" />
                    <span>
                      <span className="text-accent font-semibold">Superpoder: </span>
                      {a.superpoder}
                    </span>
                  </p>
                  <a
                    href={`mailto:${a.email}`}
                    className="pt-3 sm:pt-4 flex items-center justify-center gap-1.5 text-white/45 hover:text-accent text-xs sm:text-sm transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="sm:hidden">Correo</span>
                    <span className="hidden sm:inline truncate">{a.email}</span>
                  </a>
                </div>
              </motion.li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
