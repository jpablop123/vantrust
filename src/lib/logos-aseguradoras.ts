import type { StaticImageData } from "next/image";
import afiancol from "../../public/aseguradoras/afiancol.png";
import allianz from "../../public/aseguradoras/allianz.png";
import axa from "../../public/aseguradoras/axa-colpatria.png";
import colmena from "../../public/aseguradoras/colmena.png";
import coomeva from "../../public/aseguradoras/coomeva.png";
import equidad from "../../public/aseguradoras/equidad.png";
import globalSeguros from "../../public/aseguradoras/global-seguros.png";
import hdi from "../../public/aseguradoras/hdi.png";
import mundial from "../../public/aseguradoras/mundial.png";
import positiva from "../../public/aseguradoras/positiva.png";
import previsora from "../../public/aseguradoras/previsora.png";
import qualitas from "../../public/aseguradoras/qualitas.png";
import sbs from "../../public/aseguradoras/sbs.png";
import bolivar from "../../public/aseguradoras/bolivar.png";
import solidaria from "../../public/aseguradoras/solidaria.png";
import solunion from "../../public/aseguradoras/solunion.png";
import sura from "../../public/aseguradoras/sura.png";
import zurich from "../../public/aseguradoras/zurich.png";

// Logos de las aseguradoras aliadas (fuentes en docs/diseno/logos-aseguradoras.md).
// La llave es el nombre exacto en INSURERS. Si una aseguradora no tiene logo
// aquí, el sitio muestra su nombre.
// Pendiente legal: confirmar que los acuerdos de intermediación permiten
// mostrar cada logo.
export const LOGOS_ASEGURADORAS: Record<string, StaticImageData> = {
  Afiancol: afiancol,
  Allianz: allianz,
  "AXA Colpatria": axa,
  "Colmena Seguros": colmena,
  Coomeva: coomeva,
  "Equidad Seguros": equidad,
  "Global Seguros": globalSeguros,
  "HDI Seguros": hdi,
  "Mundial Seguros": mundial,
  Positiva: positiva,
  "Previsora Seguros": previsora,
  "Quálitas": qualitas,
  "SBS Seguros": sbs,
  "Seguros Bolívar": bolivar,
  Solidaria: solidaria,
  Solunion: solunion,
  Sura: sura,
  Zurich: zurich,
};
