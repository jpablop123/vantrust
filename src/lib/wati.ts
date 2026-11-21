import "server-only";

// Conexión con WATI (WhatsApp Business API), versión 3.
// Docs: https://docs.wati.io/reference — auth con Bearer token.
// Sin WATI_API_URL y WATI_API_TOKEN la sección de WhatsApp muestra cómo
// conectarlo y nada se rompe.

export interface ChatWati {
  /** Lo que se usa como "target" en la API: id de conversación o teléfono. */
  target: string;
  nombre: string;
  /** Teléfono con indicativo, sin "+" (573001234567). */
  telefono: string;
  actualizado: string | null;
  /** true si viene de la lista de conversaciones; false si es solo un contacto. */
  conConversacion: boolean;
}

export interface MensajeWati {
  id: string;
  texto: string;
  tipo: string;
  /** true = lo envió la agencia (owner en WATI). */
  enviado: boolean;
  fecha: string;
  estado: string | null;
  operador: string | null;
  evento: string;
  error: string | null;
}

export class ErrorWati extends Error {
  constructor(
    public status: number,
    mensaje: string
  ) {
    super(mensaje);
  }
}

export function watiConfigurado(): boolean {
  return Boolean(process.env.WATI_API_URL && process.env.WATI_API_TOKEN);
}

async function pedir<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const base = (process.env.WATI_API_URL || "").replace(/\/+$/, "");
  const token = process.env.WATI_API_TOKEN || "";
  if (!base || !token) throw new ErrorWati(0, "WATI no está configurado");
  const res = await fetch(`${base}${ruta}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const texto = await res.text();
  let json: unknown = null;
  try {
    json = texto ? JSON.parse(texto) : null;
  } catch {
    // 401/403 pueden venir en texto plano o vacíos.
  }
  if (!res.ok) {
    const msg = (json as { message?: string } | null)?.message || texto || `WATI respondió ${res.status}`;
    throw new ErrorWati(res.status, msg.slice(0, 300));
  }
  return json as T;
}

const soloDigitos = (s: string) => (s || "").replace(/\D/g, "");

/** Últimos 10 dígitos: así se cruza con leads.telefono_norm. */
export const telefonoNorm = (s: string) => soloDigitos(s).slice(-10);

// La lista cambia poco; se guarda unos segundos para no gastar el límite de la API.
let cacheChats: { hasta: number; chats: ChatWati[] } | null = null;

/** Chats para la bandeja: conversaciones de WATI; si no hay, los contactos. */
export async function listarChats(): Promise<ChatWati[]> {
  if (cacheChats && cacheChats.hasta > Date.now()) return cacheChats.chats;

  type Conv = { id: string; contact_id?: string; contact_name?: string; last_updated?: string; started_date?: string; channel_type?: string };
  type Contacto = { id: string; wa_id?: string; phone?: string; name?: string; last_updated?: string };

  const [conv, contactos] = await Promise.all([
    pedir<{ conversation_list: Conv[] | null }>(`/conversations?page_number=1&page_size=100&channel_type=whatsapp`),
    pedir<{ contact_list: Contacto[] | null }>(`/contacts?page_number=1&page_size=100`),
  ]);

  const porContacto = new Map((contactos.contact_list ?? []).map((c) => [c.id, c]));
  const chats: ChatWati[] = [];
  const vistos = new Set<string>();

  for (const c of conv.conversation_list ?? []) {
    const contacto = c.contact_id ? porContacto.get(c.contact_id) : undefined;
    const telefono = soloDigitos(contacto?.wa_id || contacto?.phone || "");
    chats.push({
      target: c.id,
      nombre: limpiarNombre(c.contact_name || contacto?.name || telefono),
      telefono,
      actualizado: c.last_updated || c.started_date || null,
      conConversacion: true,
    });
    if (telefono) vistos.add(telefono);
  }
  for (const c of contactos.contact_list ?? []) {
    const telefono = soloDigitos(c.wa_id || c.phone || "");
    if (!telefono || vistos.has(telefono)) continue;
    chats.push({ target: telefono, nombre: limpiarNombre(c.name || telefono), telefono, actualizado: c.last_updated || null, conConversacion: false });
  }

  chats.sort((a, b) => Date.parse(b.actualizado || "0") - Date.parse(a.actualizado || "0"));
  cacheChats = { hasta: Date.now() + 20_000, chats };
  return chats;
}

/** Nombres de WhatsApp a veces vienen repetidos o larguísimos. */
function limpiarNombre(n: string): string {
  const palabras = n.trim().split(/\s+/);
  const unicas: string[] = [];
  for (const p of palabras) if (!unicas.slice(-6).includes(p)) unicas.push(p);
  const s = unicas.join(" ");
  return s.length > 60 ? `${s.slice(0, 57)}…` : s;
}

/**
 * Mensajes de un chat, del más viejo al más nuevo. Sin conversación: lista vacía.
 * `paginas`: cuántas páginas de 100 leer como máximo (la sincronización lee
 * varias para no perder mensajes si entraron muchos entre una revisión y otra);
 * `hasta`: deja de pedir páginas cuando ya llegó a mensajes anteriores a esa fecha.
 */
export async function mensajesDe(target: string, opts: { paginas?: number; hasta?: number } = {}): Promise<MensajeWati[]> {
  type M = {
    id?: string;
    text?: string | null;
    type?: string;
    owner?: boolean;
    created?: string;
    timestamp?: string;
    status?: string | null;
    operator_name?: string | null;
    event_type?: string;
    failed_detail?: string | null;
  };
  try {
    const crudos: M[] = [];
    const paginas = Math.max(1, opts.paginas ?? 1);
    for (let pagina = 1; pagina <= paginas; pagina++) {
      const r = await pedir<{ message_list: M[] | null }>(
        `/conversations/${encodeURIComponent(target)}/messages?page_number=${pagina}&page_size=100`
      );
      const lista = r.message_list ?? [];
      crudos.push(...lista);
      if (lista.length < 100) break;
      // Ya se alcanzó lo que estaba guardado: no hace falta seguir hacia atrás.
      const masViejo = Math.min(...lista.map((m) => Date.parse(m.created || "") || Infinity));
      if (opts.hasta && masViejo <= opts.hasta) break;
    }
    const vistos = new Set<string>();
    return crudos
      .filter((m) => (m.id ? !vistos.has(m.id) && vistos.add(m.id) : true))
      .filter((m) => (m.event_type ?? "message") === "message" || m.text)
      .map((m, i) => ({
        id: m.id || `m${i}`,
        texto: m.text ?? "",
        tipo: m.type || "text",
        enviado: Boolean(m.owner),
        fecha: m.created || (m.timestamp && /^\d+$/.test(m.timestamp) ? new Date(Number(m.timestamp) * 1000).toISOString() : m.timestamp || ""),
        estado: m.status ?? null,
        operador: m.operator_name ?? null,
        evento: m.event_type || "message",
        error: m.failed_detail ?? null,
      }))
      .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha));
  } catch (e) {
    if (e instanceof ErrorWati && e.status === 404) return [];
    throw e;
  }
}

/** Mensaje de texto libre. Solo funciona dentro de la ventana de 24 h de WhatsApp. */
export async function enviarTexto(target: string, texto: string): Promise<void> {
  await pedir(`/conversations/messages/text`, {
    method: "POST",
    body: JSON.stringify({ target, text: texto }),
  });
  cacheChats = null;
}

export interface ConversacionWati {
  id: string;
  contactoId: string | null;
  nombre: string;
  actualizado: string | null;
}

/** Todas las conversaciones de WhatsApp (pagina de 100 en 100). */
export async function todasLasConversaciones(tope = 2000): Promise<ConversacionWati[]> {
  type Conv = { id: string; contact_id?: string; contact_name?: string; last_updated?: string; started_date?: string };
  const out: ConversacionWati[] = [];
  for (let pagina = 1; out.length < tope; pagina++) {
    const r = await pedir<{ conversation_list: Conv[] | null }>(
      `/conversations?page_number=${pagina}&page_size=100&channel_type=whatsapp`
    );
    const lista = r.conversation_list ?? [];
    for (const c of lista)
      out.push({ id: c.id, contactoId: c.contact_id ?? null, nombre: c.contact_name || "", actualizado: c.last_updated || c.started_date || null });
    if (lista.length < 100) break;
  }
  return out;
}

const telefonosDeContacto = new Map<string, string>();

/** Teléfono (con indicativo) de un contacto de WATI; "" si no tiene. Se recuerda. */
export async function telefonoDeContacto(contactoId: string): Promise<string> {
  if (telefonosDeContacto.has(contactoId)) return telefonosDeContacto.get(contactoId)!;
  const c = await pedir<{ wa_id?: string; phone?: string }>(`/contacts/${encodeURIComponent(contactoId)}`).catch(() => null);
  const tel = soloDigitos(c?.wa_id || c?.phone || "");
  telefonosDeContacto.set(contactoId, tel);
  return tel;
}
