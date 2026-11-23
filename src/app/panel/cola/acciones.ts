"use server";

import { revalidatePath } from "next/cache";
import { miembroActual } from "@/lib/panel/sesion";
import { aplicarAccion, registrarVista as registrar } from "@/lib/panel/acciones-lead";

// Capa de presentación: lee el formulario y la sesión. Las reglas viven en
// src/lib/panel/acciones-lead.ts.

export type EstadoAccion = { ok?: string; error?: string; seguimiento?: string | null } | undefined;

const campo = (form: FormData, k: string) => String(form.get(k) ?? "");

export async function actuarSobreLead(_: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  const sesion = await miembroActual();
  if (!sesion.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
  const r = await aplicarAccion(sesion.miembro, {
    accion: campo(form, "accion"),
    leadId: campo(form, "leadId"),
    nota: campo(form, "nota"),
    resultado: campo(form, "resultado"),
    seguimiento: campo(form, "seguimiento"),
    aseguradoras: form.getAll("aseguradora_item").map(String),
    aseguradoraOtra: campo(form, "aseguradora_otra"),
    aseguradora: campo(form, "aseguradora"),
    prima: campo(form, "prima"),
    vence: campo(form, "vence"),
    motivo: campo(form, "motivo"),
  });
  if (r.ok) revalidatePath("/panel");
  return r;
}

/** Deja en el historial que alguien vio el lead o lo contactó. Nunca falla hacia la interfaz. */
export async function registrarVista(leadId: string, tipo: "visto" | "whatsapp" | "llamada") {
  const sesion = await miembroActual();
  if (!sesion.ok) return;
  await registrar(sesion.miembro, leadId, tipo).catch(() => {});
}
