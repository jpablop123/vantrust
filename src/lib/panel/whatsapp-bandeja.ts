import "server-only";
import { getSupabase } from "@/lib/supabase";

// Lecturas de la bandeja de WhatsApp. Salen de la copia que guarda la
// sincronización (whatsapp-sync.ts), no de WATI: así la página carga al instante.

export interface Conversacion {
  id: string;
  telefono_norm: string | null;
  nombre: string | null;
  ultimo_texto: string | null;
  ultimo_enviado: boolean | null;
  ultimo_at: string | null;
  esperando_desde: string | null;
  respondida: boolean;
  lead: {
    id: string;
    referencia: string;
    tipo_seguro: string;
    asignado_a: string | null;
    primer_contacto_at: string | null;
    asesor: { nombre: string } | null;
  } | null;
}

export interface Mensaje {
  id: string;
  enviado: boolean;
  texto: string | null;
  tipo: string | null;
  operador: string | null;
  estado: string | null;
  fecha: string;
}

/** Los 500 chats más recientes, con su lead y asesor. */
export async function conversacionesBandeja(): Promise<Conversacion[]> {
  const db = getSupabase();
  if (!db) return [];
  const { data } = await db
    .from("whatsapp_conversaciones")
    .select(
      "id, telefono_norm, nombre, ultimo_texto, ultimo_enviado, ultimo_at, esperando_desde, respondida, lead:leads(id, referencia, tipo_seguro, asignado_a, primer_contacto_at, asesor:asesores!leads_asignado_a_fkey(nombre))"
    )
    .not("ultimo_at", "is", null)
    .order("ultimo_at", { ascending: false })
    .limit(500);
  return (data ?? []) as unknown as Conversacion[];
}

/** Los últimos 300 mensajes de un chat, del más viejo al más nuevo. */
export async function mensajesDeChat(conversacionId: string): Promise<Mensaje[]> {
  const db = getSupabase();
  if (!db) return [];
  const { data } = await db
    .from("whatsapp_mensajes")
    .select("id, enviado, texto, tipo, operador, estado, fecha")
    .eq("conversation_id", conversacionId)
    .order("fecha", { ascending: false })
    .limit(300);
  // Se piden los más nuevos primero (si no, un chat largo mostraría los 300
  // más viejos) y se voltean para mostrarlos en orden.
  return ((data ?? []) as Mensaje[]).reverse();
}
