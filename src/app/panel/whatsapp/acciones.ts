"use server";

import { revalidatePath } from "next/cache";
import { miembroActual } from "@/lib/panel/sesion";
import { getSupabase } from "@/lib/supabase";
import { ErrorWati, enviarTexto, listarChats, telefonoNorm, watiConfigurado } from "@/lib/wati";
import { tomarChat } from "@/lib/panel/whatsapp-leads";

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

  // Solo se escribe a chats que existen en WATI. El teléfono sale del chat, no
  // del formulario: así nadie puede mandar a un número cualquiera.
  let chats;
  try {
    chats = await listarChats();
  } catch {
    return { error: "No se pudo conectar con WATI. Intenta de nuevo." };
  }
  const chat = chats.find((c) => c.target === target);
  if (!chat) return { error: "Ese chat no existe en WATI." };

  // El asesor solo escribe a sus clientes: el lead más reciente con ese
  // teléfono debe ser suyo (la misma regla con la que la página muestra el chat).
  if (r.miembro.rol !== "admin") {
    const db = getSupabase();
    const { data } = db
      ? await db
          .from("leads")
          .select("asignado_a")
          .eq("telefono_norm", telefonoNorm(chat.telefono))
          .order("created_at", { ascending: false })
          .limit(1)
      : { data: [] };
    if (!data?.length || data[0].asignado_a !== r.miembro.id) return { error: "Solo puedes escribirle a clientes asignados a ti." };
  }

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
  let chats;
  try {
    chats = await listarChats();
  } catch {
    return { error: "No se pudo conectar con WATI. Intenta de nuevo." };
  }
  const chat = chats.find((c) => c.target === target);
  if (!chat) return { error: "Ese chat no existe en WATI." };
  const res = await tomarChat(chat, r.miembro.id);
  if (!res.ok) return { error: res.duenoNombre ? `${res.error} Lo atiende ${res.duenoNombre}.` : res.error };
  revalidatePath("/panel/whatsapp");
  revalidatePath("/panel");
  return { ok: `Listo: ahora es tu cliente (${res.referencia}).` };
}
