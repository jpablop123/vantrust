// Equipo de Vantrust: personas reales con nombre, cargo, correo y foto.
// Fuente: datos y fotos entregados por la agencia (9 de noviembre de 2026).
// Fotos en public/equipo/: recortadas sin fondo y alineadas (600×750).
//
// La sección presenta al equipo como un "escuadrón de protección": cada
// persona tiene un superpoder (una línea con lo que hace su cargo, sin cifras)
// y un ícono de seguro. Ajustar el texto si no coincide con el día a día.

import type { StaticImageData } from "next/image";
import fotoPatricia from "../../public/equipo/patricia.png";
import fotoPedro from "../../public/equipo/pedro.png";
import fotoMartha from "../../public/equipo/martha.png";
import fotoAlberto from "../../public/equipo/alberto.png";

export type IconoSeguro = "paraguas" | "carro" | "salud" | "empresa";

export type Asesor = {
  slug: string;
  nombre: string;
  cargo: string;
  email: string;
  foto: StaticImageData;
  superpoder: string;
  icono: IconoSeguro;
};

export const EQUIPO: Asesor[] = [
  {
    slug: "patricia-pena",
    nombre: "Patricia Peña",
    cargo: "Coordinadora de la agencia",
    email: "coordinador@vantrust.com.co",
    foto: fotoPatricia,
    superpoder: "Que ningún detalle de tu póliza se quede suelto",
    icono: "paraguas",
  },
  {
    slug: "pedro-blanco",
    nombre: "Pedro Blanco",
    cargo: "Analista operativo",
    email: "operativo@vantrust.com.co",
    foto: fotoPedro,
    superpoder: "Tener tus trámites al día, sin enredos",
    icono: "carro",
  },
  {
    slug: "martha-de-la-torre",
    nombre: "Martha De la Torre",
    cargo: "Comercial",
    email: "comercial@vantrust.com.co",
    foto: fotoMartha,
    superpoder: "Encontrar la cobertura que de verdad necesitas",
    icono: "salud",
  },
  {
    slug: "alberto-amador-rincon",
    nombre: "Alberto Amador Rincón",
    cargo: "Director de proyectos",
    email: "dproyectos@vantrust.com.co",
    foto: fotoAlberto,
    superpoder: "Armar la estrategia que protege a tu empresa",
    icono: "empresa",
  },
];
