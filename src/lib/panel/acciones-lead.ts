import "server-only";
import { getSupabase } from "@/lib/supabase";
import type { Miembro } from "@/lib/panel/sesion";
import { registrarEvento } from "@/lib/panel/eventos";
import { leadEditable } from "@/lib/panel/leads";
import { DESCANSO_DIAS, esMotivo, esResultado, puedePasar } from "@/lib/panel/reglas";
import type { Etapa } from "@/lib/panel/etiquetas";
import { INSURERS } from "@/lib/site";
import { MAX_DIAS_VENCIMIENTO, diasHasta } from "@/lib/renovaciones";

const ES_ASEGURADORA = (v: string) => (INSURERS as readonly string[]).includes(v);
/** "Sura, Allianz y AXA Colpatria" */
const enLista = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

// Capa de negocio de la cola del asesor: qué pasa con un lead cuando se
// registra un contacto, se cotiza, se gana, se pierde o se reabre. La acción
// del panel (src/app/panel/cola/acciones.ts) solo lee el formulario y llama aquí.

export type ResultadoAccion = { ok?: string; error?: string; seguimiento?: string | null };

export const ACCIONES = ["contacto", "cotizado", "ganado", "perdido", "nota", "reabrir"] as const;
export type Accion = (typeof ACCIONES)[number];

/** Lo que llega del formulario, ya como texto. */
export interface EntradaAccion {
  accion: string;
  leadId: string;
  nota: string;
  resultado: string;
  seguimiento: string;
  /** Aseguradoras marcadas al cotizar. */
  aseguradoras: string[];
  aseguradoraOtra: string;
  /** Aseguradora con que se cerró (o "otra"). */
  aseguradora: string;
  prima: string;
  vence: string;
  motivo: string;
}

/** 9:00 a. m. en Colombia (UTC-5, sin horario de verano), N días después de hoy. */
function nueveAm(dias: number): string {
  const ahora = new Date(Date.now() - 5 * 3600e3); // reloj de Bogotá
  const d = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate() + dias, 14));
  return d.toISOString();
}

function fechaSeguimiento(valor: string): string | null | "invalida" {
  if (!valor) return null;
  if (valor === "manana") return nueveAm(1);
  if (valor === "3d") return nueveAm(3);
  if (valor === "7d") return nueveAm(7);
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const d = new Date(`${valor}T14:00:00Z`); // 9:00 a. m. Colombia
    if (Number.isNaN(d.getTime())) return "invalida";
    if (d.getTime() < Date.now() - 864e5) return "invalida";
    return d.toISOString();
  }
  return "invalida";
}

/** YYYY-MM-DD desde hoy hasta ~13 meses (una póliza ya vencida no se renueva). */
function fechaVencimientoValida(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) return false;
  const dias = diasHasta(v);
  return dias >= 0 && dias <= MAX_DIAS_VENCIMIENTO;
}

const texto = (v: string | null | undefined, max = 1000) =>
  String(v ?? "").trim().replace(/\s+\n/g, "\n").slice(0, max);

export async function aplicarAccion(miembro: Miembro, form: EntradaAccion): Promise<ResultadoAccion> {
  const db = getSupabase();
  if (!db) return { error: "El panel no está conectado a la base de datos." };

  const accion = form.accion as Accion;
  if (!ACCIONES.includes(accion)) return { error: "Acción no válida." };
  const lead = await leadEditable(form.leadId, miembro);
  // Mismo mensaje si no existe o si es de otro asesor: no se revela nada.
  if (!lead) return { error: "No encontramos ese lead en tu cola." };

  const nota = texto(form.nota);
  const ahora = new Date().toISOString();
  const cambios: Record<string, unknown> = {};
  let evento: { tipo: string; detalle?: Record<string, unknown> } | null = null;
  let renovacion: { vence: string; aseguradora: string } | null = null;
  const pasarA = (etapa: Etapa) => {
    if (!puedePasar(lead.etapa, etapa)) return false;
    cambios.etapa = etapa;
    return true;
  };

  switch (accion) {
    case "contacto": {
      const resultado = form.resultado;
      if (!esResultado(resultado)) return { error: "Elige cómo te fue con el contacto." };
      const elegido = fechaSeguimiento(form.seguimiento);
      if (elegido === "invalida") return { error: "La fecha de seguimiento no es válida." };
      const descanso = DESCANSO_DIAS[resultado];
      const seguimiento = elegido ?? (descanso ? nueveAm(descanso) : null);
      const primero = !lead.primer_contacto_at;
      if (lead.etapa === "nuevo") pasarA("contactado");
      Object.assign(cambios, {
        resultado_contacto: resultado,
        ultimo_contacto_at: ahora,
        proximo_seguimiento: seguimiento,
        nota_seguimiento: nota || null,
        ...(primero ? { primer_contacto_at: ahora } : {}),
      });
      evento = {
        tipo: primero ? "contactado" : "resultado",
        detalle: { resultado, seguimiento },
      };
      break;
    }
    case "cotizado": {
      if (!pasarA("cotizado")) return { error: "Este lead no se puede marcar como cotizado." };
      // Las de la lista se validan contra el catálogo; "otra" es texto libre.
      const elegidas = form.aseguradoras.filter(ES_ASEGURADORA);
      const otra = texto(form.aseguradoraOtra, 80);
      const aseguradoras = enLista([...new Set(elegidas)].concat(otra ? [otra] : [])).slice(0, 200);
      evento = { tipo: "cotizado", detalle: aseguradoras ? { aseguradoras } : {} };
      cambios.proximo_seguimiento = fechaSeguimiento("3d");
      break;
    }
    case "ganado": {
      const prima = Number(form.prima.replace(/[^\d]/g, ""));
      const elegida = form.aseguradora;
      const aseguradora = ES_ASEGURADORA(elegida) ? elegida : elegida === "otra" ? texto(form.aseguradoraOtra, 80) : "";
      if (!prima || prima < 1000) return { error: "Escribe el valor de la prima." };
      if (!aseguradora) return { error: "Elige con qué aseguradora se cerró." };
      const vence = form.vence;
      if (!fechaVencimientoValida(vence)) return { error: "Escribe cuándo vence la póliza (máximo en 13 meses)." };
      if (!pasarA("ganado")) return { error: "Este lead no se puede cerrar como ganado." };
      Object.assign(cambios, {
        prima_valor: prima,
        aseguradora_cierre: aseguradora,
        poliza_vence: vence,
        cerrado_at: ahora,
        proximo_seguimiento: null,
      });
      evento = { tipo: "ganado", detalle: { prima, aseguradora, vence } };
      renovacion = { vence, aseguradora };
      break;
    }
    case "perdido": {
      const motivo = form.motivo;
      if (!esMotivo(motivo)) return { error: "Elige por qué se perdió." };
      if (!pasarA("perdido")) return { error: "Este lead no se puede marcar como perdido." };
      Object.assign(cambios, { motivo_perdida: motivo, cerrado_at: ahora, proximo_seguimiento: null });
      evento = { tipo: "perdido", detalle: { motivo } };
      break;
    }
    case "reabrir": {
      if (!pasarA("contactado")) return { error: "Este lead no se puede reabrir." };
      Object.assign(cambios, { cerrado_at: null, motivo_perdida: null, proximo_seguimiento: nueveAm(0) });
      evento = { tipo: "reabierto" };
      break;
    }
    case "nota": {
      if (!nota) return { error: "Escribe la nota." };
      evento = { tipo: "nota" };
      break;
    }
  }

  // Saltar directo a cotizado, ganado o perdido (salvo "no contesta") también
  // es un contacto: cuenta para el tiempo de respuesta y el último contacto.
  const huboContacto =
    accion === "cotizado" || accion === "ganado" || (accion === "perdido" && cambios.motivo_perdida !== "no_contesta");
  if (huboContacto) {
    cambios.ultimo_contacto_at = ahora;
    if (!lead.primer_contacto_at) cambios.primer_contacto_at = ahora;
  }

  if (Object.keys(cambios).length) {
    const { error } = await db.from("leads").update(cambios).eq("id", lead.id);
    if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
  }
  if (renovacion) {
    // La venta queda agendada como renovación: el cron avisa 30 días antes y
    // le crea el lead al mismo asesor. Si falla, la venta igual quedó guardada.
    const { error } = await db.from("renovaciones").upsert(
      {
        lead_id: lead.id,
        origen: "venta",
        asesor_id: lead.asignado_a ?? miembro.id,
        nombre: lead.nombre,
        telefono: lead.telefono,
        ramo: lead.tipo_seguro,
        aseguradora_actual: renovacion.aseguradora,
        placa: lead.placa,
        fecha_vencimiento: renovacion.vence,
        avisado_at: null,
        autorizacion_datos: lead.autorizacion_datos,
        autorizacion_at: lead.autorizacion_at,
      },
      { onConflict: "lead_id" }
    );
    if (error) console.error("Agendar renovación:", error.message);
  }
  if (evento) await registrarEvento({ leadId: lead.id, asesorId: miembro.id, tipo: evento.tipo, nota: nota || null, detalle: evento.detalle });
  return {
    ok: "Guardado",
    seguimiento: "proximo_seguimiento" in cambios ? (cambios.proximo_seguimiento as string | null) : undefined,
  };
}

const ESPERA_MIN: Record<"visto" | "whatsapp" | "llamada", number> = { visto: 30, whatsapp: 2, llamada: 2 };

/**
 * Deja en el historial que alguien vio el lead o lo contactó (WhatsApp o
 * llamada). Sin repetir: la misma persona no suma otro "visto" del mismo lead
 * en 30 minutos. Nunca falla hacia la interfaz.
 */
export async function registrarVista(miembro: Miembro, leadId: string, tipo: "visto" | "whatsapp" | "llamada") {
  if (!(tipo in ESPERA_MIN)) return;
  const db = getSupabase();
  if (!db) return;
  const lead = await leadEditable(leadId, miembro);
  if (!lead) return;
  const desde = new Date(Date.now() - ESPERA_MIN[tipo] * 60e3).toISOString();
  const { count } = await db
    .from("lead_eventos")
    .select("id", { count: "exact", head: true })
    .eq("lead_id", lead.id)
    .eq("asesor_id", miembro.id)
    .eq("tipo", tipo)
    .gte("created_at", desde);
  if (count) return;
  await registrarEvento({ leadId: lead.id, asesorId: miembro.id, tipo });
}
