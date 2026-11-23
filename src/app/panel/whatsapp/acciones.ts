"use server";

import { revalidatePath } from "next/cache";
import { miembroActual } from "@/lib/panel/sesion";
import { enviarDesdePanel, tomarChat } from "@/lib/panel/whatsapp-leads";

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
