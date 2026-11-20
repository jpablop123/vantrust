"use server";

import { revalidatePath } from "next/cache";
import { miembroActual } from "@/lib/panel/sesion";
import { getSupabase } from "@/lib/supabase";
import { ErrorWati, enviarTexto, telefonoNorm, watiConfigurado } from "@/lib/wati";

export type EstadoEnvio = { ok?: boolean; error?: string } | undefined;

/** Envía un mensaje de texto por WATI. El asesor solo puede escribir a sus leads. */
export async function enviarMensaje(_: EstadoEnvio, form: FormData): Promise<EstadoEnvio> {
  const r = await miembroActual();
  if (!r.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
  if (!watiConfigurado()) return { error: "WhatsApp (WATI) no está conectado." };

  const target = String(form.get("target") || "").trim().slice(0, 120);
  const telefono = String(form.get("telefono") || "");
  const texto = String(form.get("texto") || "").trim();
  if (!target || !texto) return { error: "Escribe un mensaje." };
  if (texto.length > 4000) return { error: "El mensaje es muy largo (máximo 4.000 caracteres)." };

  if (r.miembro.rol !== "admin") {
    const db = getSupabase();
    const { data } = db
      ? await db.from("leads").select("id").eq("telefono_norm", telefonoNorm(telefono)).eq("asignado_a", r.miembro.id).limit(1)
      : { data: [] };
    if (!data?.length) return { error: "Solo puedes escribirle a clientes asignados a ti." };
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
