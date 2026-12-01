import { NextRequest, NextResponse, after } from "next/server";
import { normalizarCelular, celularValido, placaValida } from "@/lib/validacion";
import { EMAIL_VALIDO, dentroDelLimite, ipDe } from "@/lib/limite";
import { alertarAdmin } from "@/lib/alertas";
import { avisar, type Aviso } from "@/lib/avisos/cola";
import { INSURANCE_LABELS, type Atribucion, type Estado, type LeadData } from "@/lib/avisos/lead-web";
import { completeLead, insertLead } from "@/lib/leads/guardar";

// Capa de entrada: valida y sanea. Guardar vive en src/lib/leads/guardar.ts y
// los avisos salen por la cola (src/lib/avisos/cola.ts), que los reintenta.
//
// Flujo en dos pasos:
//   POST  → paso 1 (nombre + WhatsApp + ramo). Crea el lead "parcial" y avisa
//           al equipo de una vez: un lead a medias ya se puede llamar.
//   PATCH → paso 2 (datos del ramo). Marca el lead "completo" y reenvía el
//           detalle. Se identifica por el id que devolvió el POST.
// Un cliente puede mandar estado "completo" en el POST si ya tiene todo.

// Anti-spam: el mismo celular solo puede enviar una vez cada 10 minutos.
// El conteo es compartido entre las copias del servidor (src/lib/limite.ts).
const MISMO_CELULAR_MS = 10 * 60 * 1000;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ── Saneado ───────────────────────────────────────────────────────────────

const str = (v: unknown, max = 300) =>
  typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "";

function sanitize(raw: Record<string, unknown>): LeadData {
  const detalles: Record<string, string> = {};
  if (raw.detalles && typeof raw.detalles === "object") {
    for (const [k, v] of Object.entries(raw.detalles as Record<string, unknown>)) {
      const val = str(v, 1000);
      if (val) detalles[str(k, 120)] = val;
    }
  }
  const a = (raw.atribucion && typeof raw.atribucion === "object"
    ? raw.atribucion
    : {}) as Record<string, unknown>;
  const atribucion: Atribucion = {
    utm_source: str(a.utm_source, 200),
    utm_medium: str(a.utm_medium, 200),
    utm_campaign: str(a.utm_campaign, 200),
    utm_content: str(a.utm_content, 200),
    utm_term: str(a.utm_term, 200),
    gclid: str(a.gclid, 200),
    fbclid: str(a.fbclid, 200),
    landing_page: str(a.landing_page, 200),
    referrer: str(a.referrer, 300),
  };
  // Ramo fuera de la lista: no se rechaza (un enlace con un slug nuevo no
  // debe perder el lead), entra como "otro" y el asesor ve lo que llegó.
  let tipoSeguro = str(raw.tipoSeguro, 40);
  if (tipoSeguro && !Object.hasOwn(INSURANCE_LABELS, tipoSeguro)) {
    detalles["Ramo indicado"] = tipoSeguro;
    tipoSeguro = "otro";
  }
  return {
    nombre: str(raw.nombre, 120),
    email: str(raw.email, 200),
    telefono: normalizarCelular(str(raw.telefono, 30)),
    ciudad: str(raw.ciudad, 80),
    tipoSeguro,
    horario: str(raw.horario, 40),
    placa: str(raw.placa, 10).toUpperCase().replace(/[^A-Z0-9]/g, ""),
    mensaje: str(raw.mensaje, 1000),
    marca_carro: str(raw.marca_carro, 60),
    modelo_carro: str(raw.modelo_carro, 60),
    anno_carro: str(raw.anno_carro, 4),
    uso_diario: str(raw.uso_diario, 60),
    fuente: str(raw.fuente, 80),
    detalles,
    atribucion,
    autorizacion: raw.autorizacion === true,
    event_id: str(raw.event_id, 100),
    fbp: str(raw.fbp, 200),
    fbc: str(raw.fbc, 300),
  };
}

// ── Handlers ──────────────────────────────────────────────────────────────

async function readBody(req: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const raw = await readBody(req);
    if (!raw) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
    const data = sanitize(raw);
    const estado: Estado = raw.estado === "completo" ? "completo" : "parcial";

    // Freno a bots: máximo 8 envíos por IP cada 10 minutos (una oficina con la
    // misma IP puede mandar varios; un script que dispara cientos, no).
    if (!(await dentroDelLimite(`leads:${ipDe(req.headers)}`, 8, 10 * 60_000))) {
      return NextResponse.json({ error: "Demasiadas solicitudes seguidas. Intenta en unos minutos o escríbenos por WhatsApp." }, { status: 429 });
    }

    // El correo NO es obligatorio: el contacto principal es WhatsApp.
    if (!data.nombre || !data.telefono || !data.tipoSeguro) {
      return NextResponse.json(
        { error: "Campos requeridos faltantes" },
        { status: 400 }
      );
    }
    if (!celularValido(data.telefono)) {
      return NextResponse.json(
        { error: "Ingresa un celular colombiano válido (ej: 3001234567)" },
        { status: 400 }
      );
    }
    // Placa obligatoria en los formularios de carro. La ventana de "te
    // llamamos" (fuente cta_*) no la pide: ahí la persona solo pidió contacto.
    if (data.tipoSeguro === "vehiculo" && !data.fuente?.startsWith("cta_") && !placaValida(data.placa)) {
      return NextResponse.json(
        { error: "Escribe la placa del vehículo (ej: ABC123)" },
        { status: 400 }
      );
    }
    // Correo opcional, pero si viene debe ser válido: a esa dirección sale la confirmación.
    if (data.email && !EMAIL_VALIDO.test(data.email)) {
      return NextResponse.json({ error: "El correo no parece válido (ej: nombre@correo.com)" }, { status: 400 });
    }
    // Ley 1581: sin autorización expresa no se puede tratar el dato.
    if (!data.autorizacion) {
      return NextResponse.json(
        { error: "Debes autorizar el tratamiento de tus datos para continuar" },
        { status: 400 }
      );
    }

    // Anti-spam: mismo celular, una vez cada 10 minutos.
    if (!(await dentroDelLimite(`tel:${data.telefono}`, 1, MISMO_CELULAR_MS))) {
      return NextResponse.json(
        { error: "Ya tenemos tu solicitud, te contactamos pronto" },
        { status: 429 }
      );
    }

    // El id se genera aquí y no en la BD: así el paso 2 funciona aunque
    // Supabase no esté configurado (solo se pierde la actualización en BD).
    const id = crypto.randomUUID();

    // Guardar va antes de responder: es lo único que no puede perderse si la
    // función se corta. Si falla, igual se avisa por Telegram y correo.
    try {
      data.referencia = await insertLead(id, data, estado);
    } catch (e) {
      // El lead igual sale por Telegram y correo, pero no quedó en el panel.
      console.error("Supabase failed:", e);
      // Sin datos personales en la alerta: ya salieron en el aviso del grupo y el correo.
      const hora = new Date().toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "short", timeStyle: "short" });
      after(() =>
        alertarAdmin(
          "Un lead de la web NO se guardó en el panel",
          `${e instanceof Error ? e.message : e} · ${hora} · ${data.tipoSeguro} · fuente: ${data.fuente || "sin fuente"}. Los datos del cliente salieron en el aviso del grupo y en el correo de esa hora.`
        )
      );
    }

    // Datos de la petición para Conversions API (no se guardan en la BD).
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
    const userAgent = req.headers.get("user-agent") || undefined;
    const url = req.headers.get("referer") || undefined;

    // Los avisos quedan en la cola antes de responder y salen después: la
    // persona ve "listo" sin esperar a Telegram, Resend, Google ni Meta, y si
    // alguno falla se reintenta. Sin lead guardado no hay a quién asignar.
    const guardado = Boolean(data.referencia);
    const avisos: Aviso[] = [
      {
        tipo: "meta_capi",
        datos: {
          lead: {
            eventId: data.event_id || "",
            telefono: data.telefono,
            email: data.email,
            nombre: data.nombre,
            ciudad: data.ciudad,
            tipoSeguro: data.tipoSeguro,
            fbp: data.fbp,
            fbc: data.fbc,
            fbclid: data.atribucion?.fbclid,
            ip,
            userAgent,
            url,
          },
        },
      },
      { tipo: "lead_correo", datos: { data, estado } },
      { tipo: "lead_sheets", datos: { data } },
      { tipo: "lead_whatsapp_comercial", datos: { data } },
      { tipo: "lead_telegram", datos: { data, estado } },
      { tipo: "lead_confirmacion", datos: { data } },
      // Panel: reparte el lead y avisa al asesor.
      ...(guardado ? [{ tipo: "asignar", datos: {} } as Aviso] : []),
    ];
    await avisar(avisos.map((av) => ({ ...av, leadId: guardado ? id : null }) as Aviso));

    return NextResponse.json({ success: true, id, referencia: data.referencia || "" });
  } catch (error) {
    console.error("Lead API error:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const raw = await readBody(req);
    if (!raw) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
    const id = str(raw.id, 40);
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "Lead no encontrado" }, { status: 400 });
    }
    const data = sanitize(raw);
    if (!data.nombre || !data.telefono || !data.tipoSeguro) {
      return NextResponse.json(
        { error: "Campos requeridos faltantes" },
        { status: 400 }
      );
    }

    if (data.email && !EMAIL_VALIDO.test(data.email)) {
      return NextResponse.json({ error: "El correo no parece válido (ej: nombre@correo.com)" }, { status: 400 });
    }

    let existe = true;
    try {
      const r = await completeLead(id, data);
      existe = r.existe;
      data.referencia = r.referencia;
    } catch (e) {
      // Falla de BD: se avisa igual para no perder el detalle del lead.
      console.error("Supabase failed:", e);
    }
    if (!existe) {
      return NextResponse.json({ error: "Lead no encontrado" }, { status: 404 });
    }

    const leadId = data.referencia ? id : null;
    await avisar([
      { tipo: "lead_correo", leadId, datos: { data, estado: "completo" } },
      { tipo: "lead_telegram", leadId, datos: { data, estado: "completo" } },
      // Si el correo llegó recién en el paso 2, la confirmación sale ahora.
      ...(raw.emailNuevo === true ? [{ tipo: "lead_confirmacion", leadId, datos: { data } } as Aviso] : []),
    ]);

    return NextResponse.json({ success: true, id, referencia: data.referencia || "" });
  } catch (error) {
    console.error("Lead API PATCH error:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
