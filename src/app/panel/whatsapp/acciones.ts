"use server";

import { revalidatePath } from "next/cache";
import { miembroActual } from "@/lib/panel/sesion";
import { getSupabase } from "@/lib/supabase";
import { after } from "next/server";
import { ErrorWati, enviarTexto, watiConfigurado } from "@/lib/wati";
import { tomarLead } from "@/lib/panel/whatsapp-leads";
import { sincronizarWhatsApp } from "@/lib/panel/whatsapp-sync";

export type EstadoEnvio = { ok?: boolean; error?: string } | undefined;

/** Envía un mensaje de texto por WATI. El asesor solo puede escribir a sus leads. */
export async function enviarMensaje(_: EstadoEnvio, form: FormData): Promise<EstadoEnvio> {
  const r = await miembroActual();
  if (!r.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
  if (!watiConfigurado()) return { error: "WhatsApp (WATI) no está conectado." };

  const target = String(form.get("target") || "").trim().slice(0, 120);
  const texto = String(form.get("texto") || "").trim();
  if (!target || !texto) return { error: "Escribe un mensaje." };
  if (texto.length > 4000) return { error: "El mensaje es muy largo (máximo 4.000 caracteres)." };

  // El chat y su lead salen de la base (la sincronización los guarda): nadie
  // puede mandar a un número cualquiera. El asesor solo escribe a sus clientes.
  const db = getSupabase();
  if (!db) return { error: "El panel no está conectado a la base de datos." };
  const { data: conv } = await db
    .from("whatsapp_conversaciones")
    .select("id, lead_id, lead:leads(asignado_a, primer_contacto_at, etapa)")
    .eq("id", target)
    .maybeSingle();
  if (!conv) return { error: "Ese chat no existe." };
  const lead = (conv as unknown as { lead: { asignado_a: string | null; primer_contacto_at: string | null; etapa: string } | null }).lead;
  if (r.miembro.rol !== "admin" && lead?.asignado_a !== r.miembro.id) return { error: "Solo puedes escribirle a clientes asignados a ti." };

  try {
    await enviarTexto(target, texto);
  } catch (e) {
    if (e instanceof ErrorWati) {
      if (e.status === 400)
        return { error: "WhatsApp no dejó enviarlo. Si pasaron más de 24 h desde el último mensaje del cliente, hay que usar una plantilla aprobada." };
      if (e.status === 401 || e.status === 403) return { error: "La clave de WATI no tiene permiso para enviar mensajes." };
      if (e.status === 429) return { error: "WATI está limitando los envíos. Intenta en un minuto." };
    }
    console.error("WATI enviar:", e);
    return { error: "No se pudo enviar. Intenta de nuevo." };
  }
  // Queda registrado que se le contestó (y quién).
  if (conv.lead_id) {
    const ahora = new Date().toISOString();
    await db
      .from("leads")
      .update({ ultimo_contacto_at: ahora, ...(lead && !lead.primer_contacto_at ? { primer_contacto_at: ahora } : {}), ...(lead?.etapa === "nuevo" ? { etapa: "contactado" } : {}) })
      .eq("id", conv.lead_id);
    await db.from("lead_eventos").insert({ lead_id: conv.lead_id, asesor_id: r.miembro.id, tipo: "whatsapp", nota: texto.slice(0, 500), detalle: { via: "panel" } });
  }
  after(() => sincronizarWhatsApp(0).catch(() => {}));
  revalidatePath("/panel/whatsapp");
  return { ok: true };
}

export type EstadoTomar = { ok?: string; error?: string } | undefined;

/** El asesor toma un chat de la bandeja compartida: queda como su lead (con código JP). */
export async function tomarCliente(_: EstadoTomar, form: FormData): Promise<EstadoTomar> {
  const r = await miembroActual();
  if (!r.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
  if (!watiConfigurado()) return { error: "WhatsApp (WATI) no está conectado." };
  const target = String(form.get("target") || "").trim().slice(0, 120);
  const db = getSupabase();
  const { data: conv } = db ? await db.from("whatsapp_conversaciones").select("lead_id").eq("id", target).maybeSingle() : { data: null };
  if (!conv?.lead_id) return { error: "Este chat no tiene un celular válido en WATI; no se puede tomar como lead." };
  const res = await tomarLead(conv.lead_id as string, r.miembro.id);
  if (!res.ok) return { error: res.duenoNombre ? `${res.error} Lo atiende ${res.duenoNombre}.` : res.error };
  revalidatePath("/panel/whatsapp");
  revalidatePath("/panel");
  return { ok: `Listo: ahora es tu cliente (${res.referencia}).` };
}
