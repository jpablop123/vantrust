import "server-only";
import { getResend } from "@/lib/resend";
import { getSupabase } from "@/lib/supabase";
import { HORARIO_LABELS } from "@/lib/horarios";
import { leadEmailHtml, confirmationEmailHtml, escapeHtml } from "@/lib/email-templates";
import { getAsesor } from "@/lib/asesor";
import { enviarTelegram } from "@/lib/telegram";
import { conTiempo, fetchConTiempo } from "@/lib/externo";

// Avisos de un lead que llegó por los formularios de la web: correo al equipo,
// Telegram al grupo, Google Sheets, WhatsApp comercial y confirmación al
// cliente. Los dispara la cola de avisos (src/lib/avisos/cola.ts), que los
// reintenta si fallan. Cada función lanza si el servicio responde con error.

export const INSURANCE_LABELS: Record<string, string> = {
  vehiculo: "Seguro de Automóvil",
  salud: "Seguro de Salud",
  hogar: "Seguro de Hogar",
  vivienda: "Seguro de Hogar",
  vida: "Seguro de Vida",
  accidentes: "Accidentes Personales",
  exequial: "Seguro Exequial",
  viajes: "Seguro de Viajes",
  mascotas: "Seguro de Mascotas",
  pyme: "Seguro Pyme",
  cumplimiento: "Póliza de Cumplimiento",
  rc: "Responsabilidad Civil",
  transporte: "Transporte de Mercancías",
  todo_riesgo: "Todo Riesgo Daños Materiales",
  otro: "Otro / No está seguro",
};

// Ramos de empresa: los que más facturan, se marcan con 🔥 en Telegram.
const RAMOS_PYME = new Set(["pyme", "cumplimiento", "rc", "transporte", "todo_riesgo"]);

export type Estado = "parcial" | "completo";

export interface Atribucion {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  fbclid?: string;
  landing_page?: string;
  referrer?: string;
}

export interface LeadData {
  nombre: string;
  email: string;
  telefono: string;
  ciudad: string;
  tipoSeguro: string;
  horario: string;
  placa: string;
  mensaje: string;
  marca_carro?: string;
  modelo_carro?: string;
  anno_carro?: string;
  uso_diario?: string;
  fuente?: string;
  // Campos específicos por ramo (salud, hogar, vida, etc.) como pares clave-valor
  detalles?: Record<string, string>;
  atribucion?: Atribucion;
  autorizacion?: boolean;
  event_id?: string;
  fbp?: string;
  fbc?: string;
  /** Código del lead que llegó por la web (JP1001…). Lo pone la base de datos. */
  referencia?: string;
}

/** Línea que identifica el lead como propio de la página web. */
const lineaReferencia = (ref?: string) =>
  ref ? `🔖 Ref. <b>${ref}</b> · llegó por la página web` : "🔖 Llegó por la página web";

// fetch() solo rechaza ante fallos de red, no ante un 4xx/5xx. Sin esto un
// token vencido de Telegram/Sheets haría que el lead se perdiera en silencio.
async function throwIfNotOk(res: Response, servicio: string) {
  if (res.ok) return;
  const detalle = await res.text().catch(() => "");
  throw new Error(`${servicio} respondió ${res.status}: ${detalle.slice(0, 300)}`);
}

type ResendCliente = NonNullable<ReturnType<typeof getResend>>;

// El SDK de Resend no acepta timeout ni signal, y ante un error no lanza:
// devuelve { error }. Aquí se pone el límite de tiempo y se lanza, para que la
// cola registre la falla y reintente.
// `clave`: la cola pasa el id del aviso. Si un envío se pasa del tiempo pero
// Resend sí lo mandó, el reintento con la misma clave no sale dos veces
// (Resend la recuerda 24 h).
async function enviarResend(resend: ResendCliente, correo: Parameters<ResendCliente["emails"]["send"]>[0], clave?: string) {
  const { error } = await conTiempo("Resend", resend.emails.send(correo, clave ? { idempotencyKey: clave } : undefined));
  if (error) throw new Error(`Resend respondió con error: ${error.name}: ${error.message}`.slice(0, 300));
}

/**
 * Correos del equipo real (dominio de Vantrust). Incluye a quien no entra al
 * panel: hay asesores que solo reciben el aviso por correo (p. ej. Pedro y
 * Martha). Para que alguien deje de recibirlo, se borra del equipo.
 */
async function correosEquipo(): Promise<string[]> {
  const db = getSupabase();
  if (!db) return [];
  const { data, error } = await db
    .from("asesores")
    .select("email")
    .ilike("email", "%@vantrust.com.co");
  if (error) {
    console.error("Correos del equipo:", error.message);
    return [];
  }
  return (data ?? []).map((a) => a.email as string).filter(Boolean);
}

export async function sendEmail(data: LeadData, estado: Estado, clave?: string) {
  const resend = getResend();
  // Admite varios destinatarios separados por coma, para que más de un asesor
  // reciba el lead sin tener que tocar el código.
  const fijos = (process.env.COMMERCIAL_EMAIL || "coordinador@vantrust.com.co,dproyectos@vantrust.com.co")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);
  // Todo el equipo recibe el aviso por correo, atienda o no los leads (en la
  // rotación solo están quienes los atienden).
  const destinatarios = [...new Set([...fijos, ...(await correosEquipo())].map((e) => e.toLowerCase()))];

  if (!resend) {
    console.warn("Email not configured (missing RESEND_API_KEY), skipping");
    return;
  }

  const tipoLabel = INSURANCE_LABELS[data.tipoSeguro] || data.tipoSeguro;
  const horarioLabel =
    HORARIO_LABELS[data.horario] || data.horario || "No especificado";
  const fecha = new Date().toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });
  const etiqueta = estado === "parcial" ? "Nuevo lead (parcial)" : "Lead completo";

  await enviarResend(resend, {
    from: process.env.RESEND_FROM_EMAIL || "Vantrust <onboarding@resend.dev>",
    to: destinatarios,
    replyTo: data.email || undefined,
    subject: `${data.referencia ? `[${data.referencia}] ` : "[Web] "}${etiqueta} - ${tipoLabel} | ${data.nombre.replace(/[\r\n]+/g, " ").slice(0, 80)}`,
    html: leadEmailHtml(data, tipoLabel, horarioLabel, fecha, estado),
  }, clave);
}

export async function sendConfirmationToCustomer(data: LeadData, clave?: string) {
  const resend = getResend();
  if (!resend || !data.email) return;

  const tipoLabel = INSURANCE_LABELS[data.tipoSeguro] || "seguro";

  const asesor = getAsesor();
  await enviarResend(resend, {
    from: process.env.RESEND_FROM_EMAIL || "Vantrust <onboarding@resend.dev>",
    to: data.email,
    subject: asesor
      ? `${asesor.nombre.split(" ")[0]} de Vantrust recibió tu solicitud`
      : "¡Gracias por confiar en Vantrust! Recibimos tu solicitud",
    html: confirmationEmailHtml(data.nombre, tipoLabel, asesor),
  }, clave);
}

export async function saveToGoogleSheets(data: LeadData) {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  const apiKey = process.env.GOOGLE_SHEETS_API_KEY;

  if (!sheetId || !apiKey) {
    console.warn("Google Sheets not configured, skipping");
    return;
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/Leads!A:O:append?valueInputOption=USER_ENTERED&key=${apiKey}`;

  const tipoLabel = INSURANCE_LABELS[data.tipoSeguro] || data.tipoSeguro;
  const horarioLabel = HORARIO_LABELS[data.horario] || data.horario || "";
  const fecha = new Date().toLocaleString("es-CO", { timeZone: "America/Bogota" });
  const detallesStr = data.detalles
    ? Object.entries(data.detalles)
        .filter(([, v]) => v && String(v).trim())
        .map(([k, v]) => `${k}: ${v}`)
        .join(" | ")
    : "";

  const res = await fetchConTiempo("Google Sheets", url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      values: [[fecha, data.nombre, data.email, data.telefono, data.ciudad, tipoLabel, data.placa, horarioLabel, data.mensaje, data.marca_carro || "", data.modelo_carro || "", data.anno_carro || "", data.uso_diario || "", data.fuente || "", detallesStr]],
    }),
  });
  await throwIfNotOk(res, "Google Sheets");
}

export async function sendWhatsAppNotification(data: LeadData) {
  const phoneId = process.env.WHATSAPP_PHONE_ID;
  const token = process.env.WHATSAPP_TOKEN;
  const commercialPhone = process.env.WHATSAPP_COMMERCIAL_PHONE;

  if (!phoneId || !token || !commercialPhone) {
    console.warn("WhatsApp not configured, skipping");
    return;
  }

  const tipoLabel = INSURANCE_LABELS[data.tipoSeguro] || data.tipoSeguro;
  const horarioLabel = HORARIO_LABELS[data.horario] || "No especificado";
  const vehiculo = [data.marca_carro, data.modelo_carro, data.anno_carro].filter(Boolean).join(" ");
  const message = `*Nuevo Lead Vantrust*${data.referencia ? ` · Ref. ${data.referencia}` : ""} (página web)\n\n*${data.nombre}*\nEmail: ${data.email || "N/A"}\nTel: ${data.telefono}\nCiudad: ${data.ciudad || "N/A"}\nSeguro: ${tipoLabel}${data.placa ? `\nPlaca: ${data.placa}` : ""}${vehiculo ? `\nVehículo: ${vehiculo}` : ""}${data.uso_diario ? `\nUso: ${data.uso_diario}` : ""}\nHorario: ${horarioLabel}\n${data.mensaje ? `Mensaje: ${data.mensaje}` : ""}${data.fuente ? `\nFuente: ${data.fuente}` : ""}`;

  const res = await fetchConTiempo("WhatsApp", `https://graph.facebook.com/v18.0/${phoneId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: commercialPhone,
      type: "text",
      text: { body: message },
    }),
  });
  await throwIfNotOk(res, "WhatsApp");
}

/** Líneas de campaña para Telegram; vacío si el lead llegó sin UTM. */
function atribucionLines(at: Atribucion = {}): string[] {
  const canal = [at.utm_source, at.utm_medium].filter(Boolean).join(" / ");
  const lines = [
    canal ? `📣 Canal: ${escapeHtml(canal)}` : "",
    at.utm_campaign ? `🎯 Campaña: ${escapeHtml(at.utm_campaign)}` : "",
    at.utm_content ? `🧩 Anuncio: ${escapeHtml(at.utm_content)}` : "",
    at.utm_term ? `🔎 Término: ${escapeHtml(at.utm_term)}` : "",
    at.gclid ? "🟦 Clic de Google Ads (gclid)" : "",
    at.fbclid ? "🟪 Clic de Meta Ads (fbclid)" : "",
    at.landing_page ? `🛬 Entró por: ${escapeHtml(at.landing_page)}` : "",
  ].filter(Boolean);
  return lines.length ? lines : ["📣 Sin campaña (orgánico o directo)"];
}

export async function sendTelegramNotification(data: LeadData, estado: Estado) {
  const tipoLabel = INSURANCE_LABELS[data.tipoSeguro] || data.tipoSeguro;
  const horarioLabel = HORARIO_LABELS[data.horario] || data.horario || "No especificado";
  const vehiculo = [data.marca_carro, data.modelo_carro, data.anno_carro]
    .filter(Boolean)
    .join(" ");

  const detalleLines = data.detalles
    ? Object.entries(data.detalles)
        .filter(([, v]) => v && String(v).trim())
        .map(([k, v]) => `• ${escapeHtml(k)}: ${escapeHtml(String(v))}`)
        .join("\n")
    : "";

  const prioridad = RAMOS_PYME.has(data.tipoSeguro) ? "🔥 " : "";
  const header =
    estado === "parcial"
      ? `🟡 ${prioridad}<b>Lead parcial</b> · solo dejó contacto, llámalo ya`
      : `🟢 ${prioridad}<b>Lead completo</b>`;

  const lines = [
    // El filter() va solo sobre las líneas opcionales: aplicarlo al arreglo
    // completo se comía los separadores en blanco, que también son falsy.
    header,
    lineaReferencia(data.referencia),
    "",
    ...[
      `👤 <b>${escapeHtml(data.nombre)}</b>`,
      `📱 ${escapeHtml(data.telefono)} · <a href="https://wa.me/57${escapeHtml(data.telefono)}">WhatsApp</a>`,
      data.email ? `📧 ${escapeHtml(data.email)}` : "",
      data.ciudad ? `📍 ${escapeHtml(data.ciudad)}` : "",
      `🛡️ ${escapeHtml(tipoLabel)}`,
      data.placa ? `🚗 Placa: ${escapeHtml(data.placa)}` : "",
      vehiculo ? `🚙 Vehículo: ${escapeHtml(vehiculo)}` : "",
      data.uso_diario ? `📊 Uso: ${escapeHtml(data.uso_diario)}` : "",
    ].filter(Boolean),
    ...(detalleLines ? ["", detalleLines] : []),
    "",
    ...[
      data.horario ? `🕒 Horario: ${escapeHtml(horarioLabel)}` : "",
      data.mensaje ? `💬 ${escapeHtml(data.mensaje)}` : "",
      data.fuente ? `🔗 Formulario: ${escapeHtml(data.fuente)}` : "",
    ].filter(Boolean),
    "",
    ...atribucionLines(data.atribucion),
  ];

  await enviarTelegram(lines.join("\n"));
}

