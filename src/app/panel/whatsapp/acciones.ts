"use server";

import { revalidatePath } from "next/cache";
import { miembroActual } from "@/lib/panel/sesion";
import { enviarDesdePanel, tomarChat } from "@/lib/panel/whatsapp-leads";
import { traerAhora } from "@/lib/panel/whatsapp-sync";

// Capa de presentación: sesión y formulario. Las reglas (quién puede escribir,
// qué queda registrado) viven en src/lib/panel/whatsapp-leads.ts.

export type EstadoEnvio = { ok?: boolean; error?: string } | undefined;

export async function enviarMensaje(_: EstadoEnvio, form: FormData): Promise<EstadoEnvio> {
  const r = await miembroActual();
  if (!r.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
  const res = await enviarDesdePanel(r.miembro, String(form.get("target") ?? ""), String(form.get("texto") ?? ""));
  if (res.error) return { error: res.error };
  revalidatePath("/panel/whatsapp");
  return { ok: true };
}

export type EstadoTomar = { ok?: string; error?: string } | undefined;

export async function tomarCliente(_: EstadoTomar, form: FormData): Promise<EstadoTomar> {
  const r = await miembroActual();
  if (!r.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
  const res = await tomarChat(r.miembro, String(form.get("target") ?? ""));
  if (res.ok) {
    revalidatePath("/panel/whatsapp");
    revalidatePath("/panel");
  }
  return res;
}

export type EstadoTraer = { ok?: string; error?: string } | undefined;

/** Botón "Traer mensajes": pide a WATI lo nuevo en ese momento. */
export async function traerMensajes(): Promise<EstadoTraer> {
  const r = await miembroActual();
  if (!r.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
  try {
    const res = await traerAhora();
    if (res.limite === "cupo") return { error: "WATI no deja traer más: se acabó el cupo del mes de su API. Se restablece el día 1." };
    if (res.limite === "velocidad") return { error: "WATI pidió esperar. Intenta en 15 minutos." };
    if (res.espera) return { error: "Ya se trajeron hace menos de un minuto. Espera un momento." };
    if (res.enOtraCopia) return { error: "Ya se están trayendo. Espera un momento." };
    revalidatePath("/panel/whatsapp");
    revalidatePath("/panel");
    const n = res.mensajesNuevos;
    return { ok: n === 0 ? "Listo. No hay mensajes nuevos." : `Listo. ${n} ${n === 1 ? "mensaje nuevo" : "mensajes nuevos"}${res.leadsCreados ? `, ${res.leadsCreados} ${res.leadsCreados === 1 ? "lead nuevo" : "leads nuevos"}` : ""}.` };
  } catch {
    return { error: "No se pudo conectar con WATI. Intenta de nuevo." };
  }
}
