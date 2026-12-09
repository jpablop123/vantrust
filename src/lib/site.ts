import { waMensajeDe } from "@/data/seguros";

// Configuración central de Vantrust — fuente única de verdad para contacto y marca.

export const SITE = {
  name: "Vantrust",
  legalName: "Vantrust Agencia de Seguros LTDA.",
  nit: "902.039.863-0", // DV calculado con algoritmo DIAN — confirmar con RUT
  city: "Barranquilla",
  tagline: "Soluciones seguras para proteger lo que más valoras.",

  // Contacto
  phoneDisplay: "+57 310 608 3637",
  phoneTel: "+573106083637",
  // WhatsApp de la empresa: el número conectado a WATI. Todo lo que entra por
  // aquí queda registrado en el panel (pestaña WhatsApp). Las llamadas siguen
  // al número de arriba.
  whatsapp: "573107894055", // formato wa.me (sin +, sin espacios)
  whatsappDisplay: "+57 310 789 4055",
  // WhatsApp de Patricia: para quien YA llenó un formulario (su lead ya está en
  // el panel). Esos chats no pasan por WATI, así que no se copian al panel.
  whatsappPatricia: "573106083637",
  // Único correo de contacto del sitio (pie, política de datos, términos).
  email: "coordinador@vantrust.com.co",

  // Dirección (sede principal)
  address: "Calle 77b No. 59-61, oficina 612",
  // Otras sedes. La dirección se muestra solo si está escrita aquí.
  sedes: [
    { ciudad: "Medellín", direccion: "Calle 8 #43C-29, El Poblado" },
    { ciudad: "Bogotá", direccion: "Calle 44A No. 50-96, La Esmeralda" },
  ],

  // Horario / respuesta
  responseTime: "1 hora",
  responseTimePhrase:
    "Nos comunicaremos contigo en un plazo aproximado de 1 hora en horario hábil (lunes a viernes, 8 a. m. a 5 p. m.).",
  hours: "Lun - Vie · 8am - 5pm",

  // Redes sociales (solo las cuentas oficiales confirmadas)
  social: {
    instagram: "https://www.instagram.com/vantrustseguros",
    linkedin: "", // TODO: URL de la página de empresa en LinkedIn (sin esto no se muestra)
    facebook: "",
  },

  // Portal de clientes
  portal: "https://vantrust.aswebseguros.co/index.php",
} as const;

// Aseguradoras aliadas (listado oficial vigente)
// Listado vigente (9 de diciembre de 2026: + Positiva y Previsora, informe de Alberto Amador). La cifra del sitio sale de
// INSURERS.length: no escribir el número a mano en ningún texto.
export const INSURERS = [
  "Afiancol",
  "Allianz",
  "AXA Colpatria",
  "Colmena Seguros",
  "Coomeva",
  "Equidad Seguros",
  "Global Seguros",
  "HDI Seguros",
  "Mundial Seguros",
  "Positiva",
  "Previsora Seguros",
  "Quálitas",
  "SBS Seguros",
  "Seguros Bolívar",
  "Solidaria",
  "Solunion",
  "Sura",
  "Zurich",
] as const;

// Número de WhatsApp: variable de entorno si existe, si no el oficial.
const WHATSAPP_NUMBER = (
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || SITE.whatsapp
).replace(/\D/g, "");

/**
 * Cambia el número de un enlace wa.me y conserva el mensaje.
 * Antes o durante el formulario: WATI. Ya lo llenó: Patricia.
 */
export function conNumeroWa(href: string, yaLleno: boolean): string {
  return href.replace(/^https:\/\/wa\.me\/\d+/, `https://wa.me/${yaLleno ? SITE.whatsappPatricia : WHATSAPP_NUMBER}`);
}

export const WA_DEFAULT = "Hola, quiero cotizar un seguro con Vantrust";

export interface WaLead {
  nombre?: string;
  tipoSeguro?: string; // etiqueta legible: "Seguro de Automóvil"
  resumen?: { label: string; value: string }[];
  /** Código del lead (JP1001…), si ya se guardó. */
  referencia?: string;
}

// Todo mensaje de WhatsApp que sale de la página lo dice al final, para que el
// asesor sepa que el contacto vino de la web (y con el código, si lo hay).
function firmaWeb(referencia?: string): string {
  return referencia ? `Ref. ${referencia} · desde la página web` : "Escribo desde la página web";
}

/** Mensaje para quien acaba de dejar sus datos y no quiere esperar. */
function mensajeDeLead(lead: WaLead): string {
  const nombre = (lead.nombre || "").trim().split(/\s+/)[0];
  const lineas = [
    `Hola${nombre ? `, soy ${nombre}` : ""}. Acabo de enviar una solicitud${
      lead.tipoSeguro ? ` de ${lead.tipoSeguro}` : ""
    } en la web y no quiero esperar.`,
    ...(lead.resumen || [])
      .filter((r) => r.value)
      .map((r) => `• ${r.label}: ${r.value}`),
  ];
  return lineas.join("\n");
}

/** Agrega la firma de la web una sola vez. */
function conFirma(texto: string, referencia?: string): string {
  if (/desde la página web/i.test(texto)) return texto;
  return `${texto}\n\n(${firmaWeb(referencia)})`;
}

/**
 * Enlace de WhatsApp con mensaje prellenado. Prioridad del texto:
 * `mensaje` explícito > resumen del `lead` > mensaje del `ramo` > genérico.
 * `ramo` acepta el slug del producto o la clave del formulario ("vehiculo").
 * `yaLleno`: la persona ya llenó el formulario → WhatsApp de Patricia.
 */
export function waLink(
  opts: { ramo?: string; mensaje?: string; lead?: WaLead; yaLleno?: boolean } = {}
): string {
  const text =
    opts.mensaje ||
    (opts.lead ? mensajeDeLead(opts.lead) : "") ||
    (opts.ramo ? waMensajeDe(opts.ramo) : "") ||
    WA_DEFAULT;
  const numero = opts.yaLleno ? SITE.whatsappPatricia : WHATSAPP_NUMBER;
  return `https://wa.me/${numero}?text=${encodeURIComponent(conFirma(text, opts.lead?.referencia))}`;
}

// Enlace mailto con asunto opcional.
export function mailtoLink(subject?: string, body?: string): string {
  const params = new URLSearchParams();
  if (subject) params.set("subject", subject);
  if (body) params.set("body", body);
  const qs = params.toString();
  return `mailto:${SITE.email}${qs ? `?${qs}` : ""}`;
}
