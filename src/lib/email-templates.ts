// Plantillas HTML de los correos de leads.
//
// Reglas de correo, distintas a las de la web: maquetación con <table>, estilos
// en línea (Gmail borra las hojas de estilo), ancho máximo 600px y nada de
// flex/grid. Las imágenes necesitan URL absoluta y muchos clientes las bloquean
// por defecto, por eso la cabecera no usa imágenes.

import { SITE, waLink } from "@/lib/site";
import type { Asesor } from "@/lib/asesor";

// Sin logo en imagen: muchos clientes de correo la bloqueaban y no se veía.
// La cabecera lleva el nombre en texto.

const NAVY = "#0A1628";
const NAVY_SOFT = "#162240";
const GOLD = "#C9A84C";
const INK = "#1a2438";
const MUTED = "#6b7280";
const LINE = "#e8eaef";

/** Escapa datos del usuario antes de meterlos en HTML. */
export function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

/** Cabecera azul con el logo. `badge` sale a la derecha (tipo de seguro). */
function header(badge?: string, centrado = false): string {
  return `
  <tr>
    <td style="background: ${NAVY}; background-image: linear-gradient(135deg, ${NAVY} 0%, ${NAVY_SOFT} 100%); padding: 26px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td align="${centrado ? "center" : "left"}" style="vertical-align: middle;">
            <p style="margin: 0; font-family: ${FONT}; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: .08em;">VANTRUST</p>
            ${
              centrado
                ? `<p style="margin: 10px 0 0; font-family: ${FONT}; color: rgba(255,255,255,.65); font-size: 13px;">${SITE.tagline}</p>`
                : `<p style="margin: 8px 0 0; font-family: ${FONT}; color: rgba(255,255,255,.6); font-size: 12px; letter-spacing: .04em; text-transform: uppercase;">Nuevo lead recibido</p>`
            }
          </td>
          ${
            badge
              ? `<td align="right" style="vertical-align: middle;">
                   <span style="display: inline-block; background: ${GOLD}; color: ${NAVY}; font-family: ${FONT}; font-size: 12px; font-weight: 700; padding: 7px 14px; border-radius: 20px; white-space: nowrap;">${escapeHtml(badge)}</span>
                 </td>`
              : ""
          }
        </tr>
      </table>
    </td>
  </tr>`;
}

function footer(extra?: string): string {
  return `
  <tr>
    <td style="background: #f7f8fa; border-top: 1px solid ${LINE}; padding: 18px 28px; text-align: center;">
      <p style="margin: 0; font-family: ${FONT}; color: #9aa2b1; font-size: 11px; line-height: 1.6;">
        ${SITE.legalName} · ${SITE.phoneDisplay} · ${SITE.email}<br />
        ${SITE.address}, ${SITE.city}
        ${extra ? `<br />${extra}` : ""}
      </p>
    </td>
  </tr>`;
}



function boton(href: string, texto: string, fondo: string, color: string): string {
  return `<a href="${href}" style="display: inline-block; background: ${fondo}; color: ${color}; font-family: ${FONT}; font-size: 14px; font-weight: 700; text-decoration: none; padding: 12px 22px; border-radius: 8px;">${texto}</a>`;
}

function wrapper(contenido: string): string {
  return `
<div style="background: #eef0f4; padding: 24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"
             style="width: 600px; max-width: 100%; background: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid ${LINE};">
        ${contenido}
      </table>
    </td></tr>
  </table>
</div>`;
}

export interface LeadEmailData {
  nombre: string;
  email: string;
  telefono: string;
  ciudad: string;
  placa: string;
  mensaje: string;
  marca_carro?: string;
  modelo_carro?: string;
  anno_carro?: string;
  uso_diario?: string;
  fuente?: string;
  detalles?: Record<string, string>;
  referencia?: string;
  atribucion?: { utm_source?: string; utm_medium?: string; utm_campaign?: string };
}

const LABEL = `font-family: ${FONT}; font-size: 10px; color: #8a94a6; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase;`;

/** 3001234567 → 300 123 4567 */
function telLegible(t: string): string {
  const d = t.replace(/\D/g, "");
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : t;
}

/** Fila de la lista final: etiqueta a la izquierda, valor a la derecha. */
function dato(label: string, value: string, ultima = false): string {
  const borde = ultima ? "" : "border-bottom: 1px solid #f1f5f9;";
  return `
  <tr>
    <td style="padding: 10px 0; ${borde} width: 120px; vertical-align: top;">
      <span style="font-family: ${FONT}; font-size: 10.5px; color: #8a94a6; font-weight: 700; text-transform: uppercase; letter-spacing: .6px;">${escapeHtml(label)}</span>
    </td>
    <td style="padding: 10px 0; ${borde} text-align: right; font-family: ${FONT}; font-size: 13px; color: #0f172a; font-weight: 600; word-break: break-word;">${value}</td>
  </tr>`;
}

/** Botón ancho de la fila de contacto (celda de tabla, no flex: Outlook). */
function botonAncho(href: string, texto: string, fondo: string, sombra: string): string {
  return `<a href="${href}" style="display: block; padding: 16px 12px; background: ${fondo}; color: #ffffff; text-align: center; border-radius: 14px; font-family: ${FONT}; font-weight: 800; font-size: 15px; text-decoration: none; box-shadow: 0 4px 12px -2px ${sombra};">${texto}</a>`;
}

/**
 * Correo que recibe el equipo con cada lead. Mismo esquema que el de Globus:
 * cabecera oscura, nombre grande, teléfono gigante y botones de contacto
 * arriba; los detalles quedan abajo. Sin imágenes: muchos clientes las bloquean.
 */
export function leadEmailHtml(
  data: LeadEmailData,
  tipoLabel: string,
  horarioLabel: string,
  fecha: string,
  estado: "parcial" | "completo" = "completo"
): string {
  const parcial = estado === "parcial";
  const vehiculo = [data.marca_carro, data.modelo_carro, data.anno_carro].filter(Boolean).join(" · ");
  const digitos = data.telefono.replace(/\D/g, "");
  const tel = escapeHtml(data.telefono);
  const primerNombre = data.nombre.trim().split(" ")[0] || "";
  const waMsg = `Hola ${primerNombre}, te escribo de Vantrust por tu solicitud de ${tipoLabel}`;
  const waHref = `https://wa.me/57${digitos}?text=${encodeURIComponent(waMsg)}`;
  const ref = data.referencia ? escapeHtml(data.referencia) : "";
  const horarioDefinido = horarioLabel && horarioLabel !== "No especificado";

  const a = data.atribucion || {};
  const origen = [a.utm_source && a.utm_medium ? `${a.utm_source} / ${a.utm_medium}` : a.utm_source, a.utm_campaign]
    .filter(Boolean)
    .join(" · ");

  // Fichas: placa y vehículo (carro) lado a lado.
  const fichas =
    data.placa || vehiculo
      ? `
    <tr>
      <td style="padding: 16px 28px 4px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: separate; border-spacing: 8px 0;">
          <tr>
            ${
              data.placa
                ? `<td style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; text-align: center; width: 50%;">
                     <p style="margin: 0 0 4px; ${LABEL} letter-spacing: 1px;">Placa</p>
                     <p style="margin: 0; font-family: ${FONT}; font-size: 22px; font-weight: 800; color: #0f172a; letter-spacing: 2px;">${escapeHtml(data.placa)}</p>
                   </td>`
                : ""
            }
            ${
              vehiculo
                ? `<td style="background: #fbf6e8; border: 1px solid #e2cd8c; border-radius: 12px; padding: 14px; text-align: center;">
                     <p style="margin: 0 0 4px; ${LABEL} color: #6b5414; letter-spacing: 1px;">Vehículo</p>
                     <p style="margin: 0; font-family: ${FONT}; font-size: 17px; font-weight: 800; color: ${NAVY}; line-height: 1.25;">${escapeHtml(vehiculo)}</p>
                   </td>`
                : ""
            }
          </tr>
        </table>
      </td>
    </tr>`
      : "";

  const filas: [string, string][] = [];
  filas.push([
    "Email",
    data.email
      ? `<a href="mailto:${escapeHtml(data.email)}" style="color: #0f172a; text-decoration: none; font-weight: 500;">${escapeHtml(data.email)}</a>`
      : `<span style="color: ${MUTED}; font-weight: 500;">No lo dejó</span>`,
  ]);
  if (data.ciudad) filas.push(["Ciudad", escapeHtml(data.ciudad)]);
  if (data.uso_diario) filas.push(["Uso diario", escapeHtml(data.uso_diario)]);
  for (const [k, v] of Object.entries(data.detalles || {})) {
    if (v && String(v).trim()) filas.push([k, escapeHtml(String(v))]);
  }
  if (horarioDefinido) filas.push(["Horario", escapeHtml(horarioLabel)]);
  if (data.fuente) filas.push(["Formulario", escapeHtml(data.fuente)]);
  if (origen) filas.push(["Origen", escapeHtml(origen)]);
  const listaFilas = filas.map(([l, v], i) => dato(l, v, i === filas.length - 1)).join("");

  const aviso = parcial
    ? `<strong style="color: ${NAVY};">Solo llenó el paso 1.</strong> Ya se puede llamar. Si termina el formulario llega otro correo con el detalle.`
    : `<strong style="color: #4a3a0c;">Contáctalo en la próxima hora.</strong>${horarioDefinido ? ` Prefiere que lo llamen: ${escapeHtml(horarioLabel)}.` : ""}`;
  const avisoFondo = parcial ? "background: #f1f4f9; border: 1px solid #dbe2ee; color: #334766;" : "background: #fbf6e8; border: 1px solid #ecdcaa; color: #6b5414;";

  return `
<div style="background: #f5f7fb; padding: 32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"
             style="width: 600px; max-width: 100%; background: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 40px -8px rgba(15,23,42,0.14);">

        <tr>
          <td style="background: ${NAVY}; background-image: linear-gradient(135deg, ${NAVY} 0%, ${NAVY_SOFT} 100%); padding: 24px 28px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="vertical-align: middle;">
                  <p style="margin: 0; font-family: ${FONT}; color: #ffffff; font-size: 20px; font-weight: 800; letter-spacing: .14em;">VANTRUST</p>
                  <p style="margin: 6px 0 0; ${LABEL} color: #a3b1c6; letter-spacing: 2px;">Nuevo lead · ${escapeHtml(fecha)}</p>
                </td>
                <td align="right" style="vertical-align: middle;">
                  ${
                    parcial
                      ? `<span style="display: inline-block; padding: 7px 14px; background: rgba(255,255,255,0.12); color: #ffffff; border: 1px solid rgba(255,255,255,0.3); border-radius: 999px; font-family: ${FONT}; font-size: 11px; font-weight: 800; letter-spacing: .6px; text-transform: uppercase; white-space: nowrap;">Parcial · paso 1</span>`
                      : `<span style="display: inline-block; padding: 7px 14px; background: ${GOLD}; color: ${NAVY}; border-radius: 999px; font-family: ${FONT}; font-size: 11px; font-weight: 800; letter-spacing: .6px; text-transform: uppercase; white-space: nowrap;">Lead completo</span>`
                  }
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <tr>
          <td style="background: ${GOLD}; background-image: linear-gradient(135deg, ${GOLD} 0%, #dcc27a 100%); padding: 12px 28px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="font-family: ${FONT}; color: ${NAVY}; font-size: 15px; font-weight: 800;">${escapeHtml(tipoLabel)}</td>
                <td align="right" style="font-family: ${FONT}; color: ${NAVY}; font-size: 12px; font-weight: 700;">${ref ? `Ref. ${ref}` : "Página web"}</td>
              </tr>
            </table>
          </td>
        </tr>

        <tr>
          <td style="padding: 28px 28px 8px; text-align: center;">
            <p style="margin: 0 0 6px; ${LABEL}">Cliente</p>
            <h1 style="margin: 0; font-family: ${FONT}; font-size: 26px; font-weight: 800; color: #0f172a; letter-spacing: -.5px; line-height: 1.15;">${escapeHtml(data.nombre)}</h1>
            <p style="margin: 6px 0 0; font-family: ${FONT}; font-size: 13px; color: #64748b; font-weight: 500;">${data.ciudad ? `${escapeHtml(data.ciudad)} · ` : ""}llegó por la página web</p>
          </td>
        </tr>

        <tr>
          <td style="padding: 14px 28px 0;">
            <p style="margin: 0; ${avisoFondo} border-radius: 12px; padding: 11px 14px; font-family: ${FONT}; font-size: 12.5px; font-weight: 600; line-height: 1.4;">${aviso}</p>
          </td>
        </tr>

        <tr>
          <td style="padding: 24px 28px 4px; text-align: center;">
            <p style="margin: 0 0 6px; ${LABEL}">WhatsApp</p>
            <a href="tel:${tel}" style="text-decoration: none; font-family: ${FONT}; font-size: 32px; font-weight: 800; color: #0f172a; letter-spacing: .5px;">${escapeHtml(telLegible(data.telefono))}</a>
          </td>
        </tr>

        <tr>
          <td style="padding: 16px 28px 8px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="width: 62%; padding-right: 4px;">${botonAncho(waHref, "Escribir por WhatsApp", "#25D366", "rgba(37,211,102,0.4)")}</td>
                <td style="width: 38%; padding-left: 4px;">${botonAncho(`tel:${tel}`, "Llamar", NAVY, "rgba(10,22,40,0.4)")}</td>
              </tr>
            </table>
            <p style="margin: 8px 0 0; text-align: center; font-family: ${FONT}; font-size: 11px; color: #8a94a6;">El mensaje de WhatsApp ya va escrito con su nombre y el seguro.</p>
          </td>
        </tr>

        ${fichas}

        ${
          data.mensaje
            ? `<tr>
          <td style="padding: 14px 28px 0;">
            <div style="background: #f1f4f9; border: 1px solid #dbe2ee; border-radius: 12px; padding: 14px;">
              <p style="margin: 0 0 6px; ${LABEL} color: #334766; letter-spacing: 1px;">Mensaje del cliente</p>
              <p style="margin: 0; font-family: ${FONT}; font-size: 13.5px; color: ${INK}; font-weight: 500; line-height: 1.5;">${escapeHtml(data.mensaje)}</p>
            </div>
          </td>
        </tr>`
            : ""
        }

        <tr>
          <td style="padding: 16px 28px 28px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${listaFilas}</table>
          </td>
        </tr>

        <tr>
          <td style="background: #f8fafc; border-top: 1px solid #eef1f6; padding: 16px 28px; text-align: center; font-family: ${FONT}; font-size: 11px; color: #64748b; line-height: 1.5;">
            ${data.email ? "Responder a este correo le escribe directo al cliente.<br />" : ""}Vantrust · Aviso automático de la página web
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</div>`;
}

/** Correo de confirmación que recibe el cliente. */
export function confirmationEmailHtml(
  nombre: string,
  tipoLabel: string,
  asesor?: Asesor | null
): string {
  const firstName = (nombre || "").trim().split(" ")[0] || "";
  const waMensaje = asesor
    ? `Hola ${asesor.nombre.split(" ")[0]}, soy ${firstName || "el cliente"}. Acabo de pedir una cotización de ${tipoLabel} en la web.`
    : "Hola, acabo de enviar una solicitud de cotización en la web";
  const waHref = asesor?.whatsapp
    ? `https://wa.me/${asesor.whatsapp}?text=${encodeURIComponent(waMensaje)}`
    : waLink({ mensaje: waMensaje, yaLleno: true });

  // Tarjeta del asesor asignado: una persona real con nombre y foto genera
  // más confianza que "un asesor". Solo aparece si está configurado.
  const tarjetaAsesor = asesor
    ? `
    <tr>
      <td style="padding: 22px 30px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="border: 1px solid ${LINE}; border-radius: 10px;">
          <tr>
            ${
              asesor.foto
                ? `<td width="76" style="padding: 16px 0 16px 18px; vertical-align: middle;">
                     <img src="${escapeHtml(asesor.foto)}" width="60" height="60" alt="${escapeHtml(asesor.nombre)}"
                          style="display: block; width: 60px; height: 60px; border-radius: 30px; object-fit: cover; border: 0;" />
                   </td>`
                : ""
            }
            <td style="padding: 16px 18px; vertical-align: middle;">
              <p style="margin: 0; font-family: ${FONT}; color: ${MUTED}; font-size: 11px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase;">Tu asesor asignado</p>
              <p style="margin: 4px 0 0; font-family: ${FONT}; color: ${NAVY}; font-size: 17px; font-weight: 700;">${escapeHtml(asesor.nombre)}</p>
              <p style="margin: 2px 0 0; font-family: ${FONT}; color: ${MUTED}; font-size: 13px;">${escapeHtml(asesor.cargo)} · Vantrust</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>`
    : "";

  return wrapper(`
    ${header(undefined, true)}

    <tr>
      <td style="padding: 32px 30px 0;">
        <h1 style="margin: 0; font-family: ${FONT}; color: ${NAVY}; font-size: 22px; font-weight: 700; line-height: 1.3;">
          ¡Gracias por confiar en Vantrust${firstName ? `, ${escapeHtml(firstName)}` : ""}!
        </h1>
        <p style="margin: 14px 0 0; font-family: ${FONT}; color: ${INK}; font-size: 15px; line-height: 1.65;">
          Recibimos tu solicitud de cotización de <strong>${escapeHtml(tipoLabel)}</strong>.
          ${
            asesor
              ? `${escapeHtml(asesor.nombre.split(" ")[0])} ya la está revisando y te escribirá por WhatsApp con opciones reales de nuestras aseguradoras aliadas.`
              : "Un asesor la está revisando y te contactará con opciones reales de nuestras aseguradoras aliadas."
          }
        </p>
      </td>
    </tr>
    ${tarjetaAsesor}

    <tr>
      <td style="padding: 22px 30px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="background: #f7f8fa; border: 1px solid ${LINE}; border-radius: 10px;">
          <tr>
            <td style="padding: 16px 18px;">
              <p style="margin: 0; font-family: ${FONT}; color: ${MUTED}; font-size: 11px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase;">Tiempo de respuesta</p>
              <p style="margin: 5px 0 0; font-family: ${FONT}; color: ${NAVY}; font-size: 16px; font-weight: 700;">Aproximadamente ${SITE.responseTime} hábil</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td style="padding: 24px 30px 4px;">
        <p style="margin: 0 0 14px; font-family: ${FONT}; color: ${MUTED}; font-size: 14px; line-height: 1.6;">
          ¿Prefieres hablar ahora? Escríbenos y te atendemos de una vez.
        </p>
        ${boton(waHref, asesor ? `Escribirle a ${escapeHtml(asesor.nombre.split(" ")[0])}` : "Escribir por WhatsApp", "#16a34a", "#ffffff")}
      </td>
    </tr>

    <tr>
      <td style="padding: 26px 30px 30px;">
        <p style="margin: 0; font-family: ${FONT}; color: #9aa2b1; font-size: 12px; line-height: 1.6;">
          Cotizar no tiene costo ni te compromete a nada. Si no solicitaste esta
          cotización, puedes ignorar este mensaje.
        </p>
      </td>
    </tr>

    ${footer()}
  `);
}
