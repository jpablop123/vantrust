import { NextRequest, NextResponse, after } from "next/server";
import { alertarAdmin } from "@/lib/alertas";
import { escapeHtml } from "@/lib/email-templates";
import { avisar, type Aviso } from "@/lib/avisos/cola";
import { guardarRenovacion } from "@/lib/leads/renovacion";
import { dentroDelLimite, ipDe } from "@/lib/limite";
import { celularValido, normalizarCelular, normalizarPlaca, placaValida } from "@/lib/validacion";
import {
  DIAS_AVISO,
  MAX_DIAS_VENCIMIENTO,
  RAMO_RENOVACION_LABEL,
  diasHasta,
} from "@/lib/renovaciones";

// Registro en la base de renovaciones (/renovacion). Si la póliza ya vence en
// menos de 30 días se avisa de una vez como urgente, entra al panel como lead
// (con el mismo código JP) y no espera al cron.

// Mismo celular, una vez cada 10 minutos (conteo compartido: src/lib/limite.ts).
const MISMO_CELULAR_MS = 10 * 60 * 1000;

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** YYYY-MM-DD que existe en el calendario (Date.parse acepta "2027-02-30"). */
function fechaReal(f: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

const ATRIB = [
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
  "gclid", "fbclid", "landing_page", "referrer",
] as const;

export async function POST(req: NextRequest) {
  let raw: Record<string, unknown>;
  try {
    raw = await req.json();
    if (!raw || typeof raw !== "object") throw new Error();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }

  if (!(await dentroDelLimite(`renovaciones:${ipDe(req.headers)}`, 6, 10 * 60_000))) {
    return NextResponse.json({ error: "Demasiadas solicitudes seguidas. Intenta en unos minutos." }, { status: 429 });
  }

  const nombre = str(raw.nombre, 120);
  const telefono = normalizarCelular(str(raw.telefono, 30));
  const ramo = str(raw.ramo, 20);
  const aseguradora = str(raw.aseguradora, 80);
  const placa = ramo === "vehiculo" ? normalizarPlaca(str(raw.placa, 10)) : "";
  const fecha = str(raw.fecha_vencimiento, 10);

  if (!nombre || !RAMO_RENOVACION_LABEL[ramo]) {
    return NextResponse.json({ error: "Campos requeridos faltantes" }, { status: 400 });
  }
  if (!celularValido(telefono)) {
    return NextResponse.json(
      { error: "Ingresa un celular colombiano válido (ej: 3001234567)" },
      { status: 400 }
    );
  }
  if (ramo === "vehiculo" && !placaValida(placa)) {
    return NextResponse.json({ error: "Escribe la placa del vehículo (ej: ABC123)" }, { status: 400 });
  }
  if (!fechaReal(fecha)) {
    return NextResponse.json({ error: "Fecha de vencimiento inválida" }, { status: 400 });
  }
  const dias = diasHasta(fecha);
  if (dias < 0 || dias > MAX_DIAS_VENCIMIENTO) {
    return NextResponse.json(
      { error: "La fecha de vencimiento debe estar dentro de los próximos 13 meses" },
      { status: 400 }
    );
  }
  if (raw.autorizacion !== true) {
    return NextResponse.json(
      { error: "Debes autorizar el tratamiento de tus datos para continuar" },
      { status: 400 }
    );
  }

  if (!(await dentroDelLimite(`tel_renovacion:${telefono}`, 1, MISMO_CELULAR_MS))) {
    return NextResponse.json(
      { error: "Ya registramos tu renovación, te avisamos antes del vencimiento" },
      { status: 429 }
    );
  }

  const a = (raw.atribucion && typeof raw.atribucion === "object"
    ? raw.atribucion
    : {}) as Record<string, unknown>;
  const atribucion = Object.fromEntries(ATRIB.map((k) => [k, str(a[k], 300) || null]));
  const urgente = dias <= DIAS_AVISO;
  const eventId = str(raw.event_id, 100);

  const { referencia, leadUrgenteId, error: fallaBd } = await guardarRenovacion({
    nombre, telefono, ramo, aseguradora, placa, fecha, dias, urgente, atribucion, eventId,
  });
  if (fallaBd) {
    // Los datos del cliente salen igual en el aviso de Telegram de abajo; la
    // alerta no los repite (mismo criterio que /api/leads).
    const hora = new Date().toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "short", timeStyle: "short" });
    after(() =>
      alertarAdmin(
        "Una renovación de la web NO se guardó en el panel",
        `${fallaBd} · ${hora} · ${ramo}${urgente ? " · urgente" : ""}. Los datos del cliente salieron en el aviso del grupo de esa hora.`
      )
    );
  }

  const fechaLabel = new Date(`${fecha}T12:00:00Z`).toLocaleDateString("es-CO", {
    dateStyle: "long",
    timeZone: "UTC",
  });
  const canal = [atribucion.utm_source, atribucion.utm_medium].filter(Boolean).join(" / ");
  const lineas = [
    urgente
      ? `⏰ <b>Renovación urgente</b> · vence en ${dias} día${dias === 1 ? "" : "s"}, contactar ya`
      : "🔁 <b>Nueva renovación registrada</b> · te aviso 30 días antes",
    referencia ? `🔖 Ref. <b>${referencia}</b> · llegó por la página web` : "🔖 Llegó por la página web",
    "",
    `👤 <b>${escapeHtml(nombre)}</b>`,
    `📱 ${telefono} · <a href="https://wa.me/57${telefono}">WhatsApp</a>`,
    `🛡️ ${escapeHtml(RAMO_RENOVACION_LABEL[ramo])}${aseguradora ? ` con ${escapeHtml(aseguradora)}` : ""}`,
    placa ? `🚗 Placa: ${placa}` : "",
    `📅 Vence: ${fechaLabel}`,
    "",
    canal ? `📣 Canal: ${escapeHtml(canal)}` : "📣 Sin campaña (orgánico o directo)",
    atribucion.utm_campaign ? `🎯 Campaña: ${escapeHtml(String(atribucion.utm_campaign))}` : "",
  ].filter((l, i, arr) => l || (i > 0 && arr[i - 1]));

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
  const userAgent = req.headers.get("user-agent") || undefined;
  const url = req.headers.get("referer") || undefined;

  await avisar([
    { tipo: "telegram", leadId: leadUrgenteId, datos: { html: lineas.join("\n") } },
    {
      tipo: "meta_capi",
      leadId: leadUrgenteId,
      datos: {
        lead: {
          eventId,
          telefono,
          nombre,
          tipoSeguro: `renovacion_${ramo}`,
          fbp: str(raw.fbp, 200) || undefined,
          fbc: str(raw.fbc, 300) || undefined,
          fbclid: (atribucion.fbclid as string) || undefined,
          ip,
          userAgent,
          url,
        },
      },
    },
    // Urgente: al panel de una vez, asignado como cualquier lead.
    ...(leadUrgenteId ? [{ tipo: "asignar", leadId: leadUrgenteId, datos: {} } as Aviso] : []),
  ]);

  return NextResponse.json({ success: true, urgente, referencia });
}
