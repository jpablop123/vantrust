// Equipo de Vantrust: personas reales con nombre, cargo, correo y foto.
// Fuente: datos y fotos entregados por la agencia (9 de noviembre de 2026).
// Fotos en public/equipo/: recortadas sin fondo y alineadas (600×750).
//

import type { StaticImageData } from "next/image";
import fotoPatricia from "../../public/equipo/patricia.png";
import fotoPedro from "../../public/equipo/pedro.png";
import fotoMartha from "../../public/equipo/martha.png";
import fotoAlberto from "../../public/equipo/alberto.png";

export type Asesor = {
  slug: string;
  nombre: string;
  cargo: string;
  /** Qué hace por el cliente, en una frase (sale de su cargo, sin inventar logros). */
  paraTi: string;
  email: string;
  foto: StaticImageData;
};

// Orden: como conoce el cliente al equipo, de quien lo atiende primero a quien
// dirige (Martha cotiza, Patricia coordina, Pedro tramita, Alberto dirige).
export const EQUIPO: Asesor[] = [
  {
    slug: "martha-de-la-torre",
    nombre: "Martha De la Torre",
    cargo: "Comercial",
    paraTi: "Te asesora y te cotiza con varias aseguradoras.",
    email: "comercial@vantrust.com.co",
    foto: fotoMartha,
  },
  {
    slug: "patricia-pena",
    nombre: "Patricia Peña",
    cargo: "Coordinadora de la agencia",
    paraTi: "Coordina tu caso de principio a fin.",
    email: "coordinador@vantrust.com.co",
    foto: fotoPatricia,
  },
  {
    slug: "pedro-blanco",
    nombre: "Pedro Blanco",
    cargo: "Analista operativo",
    paraTi: "Se encarga de los trámites de tu póliza.",
    email: "operativo@vantrust.com.co",
    foto: fotoPedro,
  },
  {
    slug: "alberto-amador-rincon",
    nombre: "Alberto Amador Rincón",
    cargo: "Director de proyectos",
    paraTi: "Lidera las soluciones para empresas.",
    email: "dproyectos@vantrust.com.co",
    foto: fotoAlberto,
  },
];
