import Link from "next/link";
import { after } from "next/server";
import { ArrowLeft, CheckCheck, Check, Clock3, Lock, MessageCircle, Search, TriangleAlert } from "lucide-react";
import { exigirMiembro } from "@/lib/panel/sesion";
import { getSupabase } from "@/lib/supabase";
import { etiquetaRamo } from "@/lib/panel/etiquetas";
import { watiConfigurado } from "@/lib/wati";
import { sincronizarWhatsApp } from "@/lib/panel/whatsapp-sync";
import BarraPanel from "@/components/panel/BarraPanel";
import AvatarAsesor from "@/components/panel/AvatarAsesor";
import Redactor, { Refrescar, TomarCliente } from "@/components/panel/whatsapp/Redactor";

export const dynamic = "force-dynamic";

// La bandeja lee de la base de datos (copia de WATI que guarda la
// sincronización), así carga al instante. La sincronización corre después de
// responder, con el cron de cada minuto y con el webhook de WATI.
// Todos (asesores y admin) ven todos los chats; solo el dueño y el admin escriben.

const ZONA = "America/Bogota";
const VENTANA_MS = 24 * 3600e3;

interface Conversacion {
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

interface Mensaje {
  id: string;
  enviado: boolean;
  texto: string | null;
  tipo: string | null;
  operador: string | null;
  estado: string | null;
  fecha: string;
}

const hora = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, hour: "numeric", minute: "2-digit" }).format(new Date(iso)).replace(/\s/g, " ");

const diaCo = (iso: string) => new Date(Date.parse(iso) - 5 * 3600e3).toISOString().slice(0, 10);

/** "Hoy", "Ayer", "lunes", "12 nov". */
function etiquetaDia(iso: string) {
  const hoy = diaCo(new Date().toISOString());
  const dias = Math.round((Date.parse(hoy) - Date.parse(diaCo(iso))) / 864e5);
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Ayer";
  if (dias < 7) return new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, weekday: "long" }).format(new Date(iso));
  return new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, day: "numeric", month: "short", year: dias > 300 ? "numeric" : undefined }).format(new Date(iso));
}

const cuandoCorto = (iso: string | null) => (!iso ? "" : etiquetaDia(iso) === "Hoy" ? hora(iso) : etiquetaDia(iso));

/** Cuánto lleva esperando: "25 min", "3 h", "2 d". */
function esperando(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h`;
  return `${Math.floor(min / 1440)} d`;
}

function dentroDeVentana(iso: string) {
  return Date.now() - Date.parse(iso) < VENTANA_MS;
}

const telefonoBonito = (t: string | null) => {
  const d = (t || "").replace(/\D/g, "");
  if (!d) return "Sin número";
  return d.length === 10 ? `+57 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : `+${d}`;
};

const iniciales = (n: string) =>
  n
    .split(/\s+/)
    .filter((p) => /^\p{L}/u.test(p))
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase() || "#";

/** Contactado: la empresa le respondió por WhatsApp o el asesor registró el contacto en el panel. */
const contactada = (c: Conversacion) => c.respondida || Boolean(c.lead?.primer_contacto_at);

export default async function WhatsAppPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const yo = await exigirMiembro();
  const sp = await searchParams;
  const elegido = typeof sp.chat === "string" ? sp.chat : "";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const ver = sp.ver === "por" || sp.ver === "contactados" ? sp.ver : "todos";
  const admin = yo.rol === "admin";
  // Alto disponible: menos la barra superior y las pestañas de abajo en celular.
  const alto = "h-[calc(100dvh-3.5rem-4.5rem)] lg:h-dvh";

  if (!watiConfigurado()) {
    return (
      <>
        <BarraPanel miembro={yo} actual="whatsapp" />
        <main className="max-w-xl mx-auto px-4 py-16 text-center">
          <span className="mx-auto w-14 h-14 rounded-full bg-[#00a884]/10 text-[#00a884] flex items-center justify-center">
            <MessageCircle className="w-7 h-7" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-primary">Conecta WhatsApp</h1>
          <p className="mt-2 text-[15px] text-slate-600">
            Agrega <code className="font-mono text-sm">WATI_API_URL</code> y <code className="font-mono text-sm">WATI_API_TOKEN</code> en las variables de entorno.
          </p>
        </main>
      </>
    );
  }

  // Trae lo nuevo de WATI después de responder: la página no espera a WATI.
  after(() => sincronizarWhatsApp().catch((e) => console.error("WhatsApp sync:", e)));

  const db = getSupabase();
  let conversaciones: Conversacion[] = [];
  if (db) {
    const { data } = await db
      .from("whatsapp_conversaciones")
      .select(
        "id, telefono_norm, nombre, ultimo_texto, ultimo_enviado, ultimo_at, esperando_desde, respondida, lead:leads(id, referencia, tipo_seguro, asignado_a, primer_contacto_at, asesor:asesores!leads_asignado_a_fkey(nombre))"
      )
      .order("ultimo_at", { ascending: false })
      .limit(500);
    conversaciones = (data ?? []) as unknown as Conversacion[];
  }

  const porContactar = conversaciones.filter((c) => !contactada(c));
  const contactadas = conversaciones.filter(contactada);
  let visibles = ver === "por" ? porContactar : ver === "contactados" ? contactadas : conversaciones;
  if (q) {
    const t = q.toLowerCase();
    const dig = q.replace(/\D/g, "");
    visibles = visibles.filter(
      (c) =>
        (c.nombre || "").toLowerCase().includes(t) ||
        (dig.length >= 3 && (c.telefono_norm || "").includes(dig)) ||
        c.lead?.referencia.toLowerCase() === t
    );
  }

  const chat = elegido ? conversaciones.find((c) => c.id === elegido) ?? null : null;
  let mensajes: Mensaje[] = [];
  if (chat && db) {
    const { data } = await db
      .from("whatsapp_mensajes")
      .select("id, enviado, texto, tipo, operador, estado, fecha")
      .eq("conversation_id", chat.id)
      .order("fecha", { ascending: true })
      .limit(300);
    mensajes = (data ?? []) as Mensaje[];
  }
  const lead = chat?.lead ?? null;
  const ultimoDelCliente = [...mensajes].reverse().find((m) => !m.enviado);
  const ventanaAbierta = Boolean(ultimoDelCliente && dentroDeVentana(ultimoDelCliente.fecha));

  const url = (cambios: Record<string, string>) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (ver !== "todos") p.set("ver", ver);
    for (const [k, v] of Object.entries(cambios)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    return `/panel/whatsapp${p.toString() ? `?${p}` : ""}`;
  };

  return (
    <>
      <BarraPanel miembro={yo} actual="whatsapp" />
      <Refrescar cada={10_000} />
      <div className={`${alto} flex bg-white`}>
        {/* ── Lista de chats ── */}
        <section aria-label="Chats" className={`${chat ? "hidden md:flex" : "flex"} w-full md:w-[360px] lg:w-[400px] shrink-0 flex-col border-r border-slate-200`}>
          <header className="shrink-0 px-4 pt-4 pb-3 space-y-3">
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-bold text-[#111b21]">WhatsApp</h1>
              <span className="text-xs font-medium text-slate-500">{conversaciones.length} {conversaciones.length === 1 ? "chat" : "chats"}</span>
            </div>
            <form action="/panel/whatsapp" className="flex items-center gap-2 rounded-lg bg-[#f0f2f5] px-3 py-2">
              <Search className="w-4 h-4 text-[#54656f]" aria-hidden="true" />
              <label className="sr-only" htmlFor="buscar-chat">Buscar chat</label>
              {ver !== "todos" && <input type="hidden" name="ver" value={ver} />}
              <input id="buscar-chat" name="q" defaultValue={q} placeholder="Buscar nombre, número o JP" className="flex-1 bg-transparent outline-none text-[15px] text-[#111b21] placeholder-[#667781]" />
            </form>
            {/* Las dos listas: por contactar y contactados */}
            <nav aria-label="Filtrar chats" className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["por", "Por contactar", porContactar.length, "bg-red-50 text-red-700 ring-red-200"],
                  ["contactados", "Contactados", contactadas.length, "bg-[#d9fdd3] text-[#008069] ring-[#25d366]/40"],
                  ["todos", "Todos", conversaciones.length, "bg-slate-100 text-primary ring-slate-300"],
                ] as const
              ).map(([k, t, n, activo]) => (
                <Link
                  key={k}
                  href={url({ ver: k === "todos" ? "" : k, chat: "" })}
                  aria-current={ver === k ? "page" : undefined}
                  className={`rounded-lg px-2 py-2 text-center text-[13px] font-semibold leading-tight transition-colors ${
                    ver === k ? `${activo} ring-1` : "bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]"
                  }`}
                >
                  <span className="block text-lg tabular-nums">{n}</span>
                  {t}
                </Link>
              ))}
            </nav>
          </header>

          {visibles.length === 0 ? (
            <p className="m-4 text-[15px] text-slate-600">
              {q ? "Ningún chat coincide con la búsqueda." : ver === "por" ? "Nadie está esperando respuesta. ¡Todo contactado!" : ver === "contactados" ? "Todavía no hay chats contactados." : "Todavía no hay conversaciones de WhatsApp."}
            </p>
          ) : (
            <ul className="flex-1 overflow-y-auto">
              {visibles.map((c) => {
                const l = c.lead;
                const activo = chat?.id === c.id;
                const nombre = c.nombre || telefonoBonito(c.telefono_norm);
                const pendiente = !contactada(c);
                return (
                  <li key={c.id}>
                    <Link
                      href={url({ chat: c.id })}
                      aria-current={activo ? "true" : undefined}
                      className={`flex items-center gap-3 px-4 py-3 transition-colors ${activo ? "bg-[#f0f2f5]" : "hover:bg-[#f5f6f6]"}`}
                    >
                      <span aria-hidden="true" className="shrink-0 w-12 h-12 rounded-full bg-[#dfe5e7] text-[#54656f] flex items-center justify-center text-sm font-semibold">
                        {iniciales(nombre)}
                      </span>
                      <span className="min-w-0 flex-1 border-b border-slate-100 pb-3 -mb-3">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-base text-[#111b21]">{nombre}</span>
                          <span className={`shrink-0 text-xs ${pendiente ? "font-semibold text-red-600" : "text-[#667781]"}`}>{cuandoCorto(c.ultimo_at)}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-[#667781]">
                          {c.ultimo_enviado && <CheckCheck className="inline w-4 h-4 -mt-0.5 mr-0.5 text-[#53bdeb]" aria-hidden="true" />}
                          {c.ultimo_texto}
                        </span>
                        <span className="mt-1 flex items-center gap-1.5 text-xs text-[#667781]">
                          {pendiente && c.esperando_desde && (
                            <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 font-bold text-red-700">Espera {esperando(c.esperando_desde)}</span>
                          )}
                          {l?.asignado_a ? (
                            <>
                              <AvatarAsesor nombre={l.asesor?.nombre ?? null} id={l.asignado_a} className="w-4 h-4 text-[7px] ring-0" />
                              <span className="truncate">
                                {l.asignado_a === yo.id ? "Tuyo" : l.asesor?.nombre.split(" ")[0]} · <span className="font-mono">{l.referencia}</span>
                              </span>
                            </>
                          ) : l ? (
                            <span className="truncate">
                              <span className="font-semibold text-amber-700">Sin asesor</span> · <span className="font-mono">{l.referencia}</span>
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ── Conversación ── */}
        {chat ? (
          <section aria-label={`Chat con ${chat.nombre || "cliente"}`} className="flex-1 min-w-0 flex flex-col">
            <header className="shrink-0 h-16 bg-[#f0f2f5] px-3 sm:px-4 flex items-center gap-3 border-l border-slate-200">
              <Link href={url({})} className="md:hidden w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-[#54656f] hover:bg-black/5" aria-label="Volver a los chats">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <span aria-hidden="true" className="shrink-0 w-10 h-10 rounded-full bg-[#dfe5e7] text-[#54656f] flex items-center justify-center text-sm font-semibold">
                {iniciales(chat.nombre || "#")}
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-base font-medium text-[#111b21]">{chat.nombre || "Cliente"}</p>
                <p className="truncate text-[13px] text-[#667781]">
                  {telefonoBonito(chat.telefono_norm)}
                  {contactada(chat) ? " · Contactado" : chat.esperando_desde ? ` · Espera hace ${esperando(chat.esperando_desde)}` : ""}
                </p>
              </div>
              {lead && (
                <Link
                  href={`/panel?lead=${lead.id}`}
                  className="hidden sm:inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 pl-1 pr-3 py-1 text-sm text-primary hover:border-slate-300"
                  title="Abrir el lead en el panel"
                >
                  {lead.asesor ? <AvatarAsesor nombre={lead.asesor.nombre} id={lead.asignado_a} className="w-7 h-7 text-[10px] ring-1" /> : <span className="w-2" />}
                  <span className="font-mono text-xs font-semibold text-accent-dark">{lead.referencia}</span>
                  <span>{etiquetaRamo(lead.tipo_seguro)}</span>
                </Link>
              )}
            </header>

            <div
              className="flex-1 overflow-y-auto px-3 sm:px-[6%] py-4 bg-[#efeae2] flex flex-col"
              style={{
                backgroundImage: "radial-gradient(rgba(0,0,0,0.035) 1px, transparent 1px), radial-gradient(rgba(0,0,0,0.025) 1px, transparent 1px)",
                backgroundSize: "22px 22px, 22px 22px",
                backgroundPosition: "0 0, 11px 11px",
              }}
            >
              <div className="mt-auto" />
              {mensajes.length === 0 ? (
                <p className="mx-auto my-6 max-w-sm rounded-lg bg-[#fff8c5] px-4 py-3 text-center text-sm text-[#54656f] shadow-sm">
                  <Lock className="inline w-3.5 h-3.5 mr-1 -mt-0.5" aria-hidden="true" />
                  Todavía no hay mensajes guardados de este chat.
                </p>
              ) : (
                <ol className="space-y-1">
                  {mensajes.map((m, i) => {
                    const nuevoDia = i === 0 || diaCo(mensajes[i - 1].fecha) !== diaCo(m.fecha);
                    const mismoAutor = i > 0 && mensajes[i - 1].enviado === m.enviado && !nuevoDia;
                    return (
                      <li key={m.id} className="contents">
                        {nuevoDia && (
                          <div className="flex justify-center py-2">
                            <span className="rounded-lg bg-white/95 px-3 py-1 text-xs font-medium text-[#54656f] shadow-sm first-letter:uppercase">{etiquetaDia(m.fecha)}</span>
                          </div>
                        )}
                        <div className={`flex ${m.enviado ? "justify-end" : "justify-start"} ${mismoAutor ? "" : "pt-1.5"}`}>
                          <div
                            className={`relative max-w-[85%] sm:max-w-[65%] rounded-lg px-2.5 pt-1.5 pb-1 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] ${
                              m.enviado ? "bg-[#d9fdd3]" : "bg-white"
                            } ${mismoAutor ? "" : m.enviado ? "rounded-tr-none" : "rounded-tl-none"}`}
                          >
                            {m.enviado && m.operador && !mismoAutor && <p className="text-xs font-semibold text-[#06cf9c] mb-0.5">{m.operador}</p>}
                            <p className="whitespace-pre-wrap break-words text-[15px] leading-snug text-[#111b21]">
                              {m.texto || <span className="italic text-[#667781]">[{m.tipo}]</span>}
                              <span className="inline-block w-16" aria-hidden="true" />
                            </p>
                            <span className="absolute right-2 bottom-1 flex items-center gap-1 text-[11px] text-[#667781]">
                              {hora(m.fecha)}
                              {m.enviado && <Palomitas estado={m.estado} />}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {!ventanaAbierta && mensajes.length > 0 && (
              <p className="shrink-0 flex items-start gap-2 bg-amber-50 border-t border-amber-200 px-4 py-2.5 text-sm text-amber-900">
                <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                Pasaron más de 24 h desde el último mensaje del cliente: WhatsApp solo permite escribirle con una plantilla aprobada.
              </p>
            )}
            {lead?.asignado_a && lead.asignado_a !== yo.id && !admin ? (
              <p className="shrink-0 bg-[#f0f2f5] px-4 py-3.5 text-center text-[15px] text-[#54656f]">
                Este cliente lo atiende <b className="text-[#111b21]">{lead.asesor?.nombre ?? "otro asesor"}</b>.
              </p>
            ) : !lead?.asignado_a && !admin ? (
              <TomarCliente target={chat.id} />
            ) : (
              <Redactor target={chat.id} bloqueado={!ventanaAbierta} />
            )}
          </section>
        ) : (
          <section className="hidden md:flex flex-1 flex-col items-center justify-center gap-3 bg-[#f0f2f5] border-l border-slate-200 text-center px-8">
            <span className="w-16 h-16 rounded-full bg-[#00a884]/10 text-[#00a884] flex items-center justify-center">
              <MessageCircle className="w-8 h-8" />
            </span>
            <h2 className="text-2xl font-light text-[#41525d]">WhatsApp de Vantrust</h2>
            <p className="max-w-md text-[15px] text-[#667781]">Elige un chat para empezar.</p>
          </section>
        )}
      </div>
    </>
  );
}

/** Palomitas de WhatsApp: una (enviado), dos grises (entregado), dos azules (leído). */
function Palomitas({ estado }: { estado: string | null }) {
  const s = (estado || "").toLowerCase();
  if (s.includes("fail") || s.includes("error")) return <TriangleAlert className="w-3.5 h-3.5 text-red-600" aria-label="No se entregó" />;
  if (s.includes("read") || s.includes("leído") || s.includes("leido")) return <CheckCheck className="w-4 h-4 text-[#53bdeb]" aria-label="Leído" />;
  if (s.includes("deliver") || s.includes("entreg")) return <CheckCheck className="w-4 h-4" aria-label="Entregado" />;
  if (s.includes("pend") || s.includes("queue")) return <Clock3 className="w-3.5 h-3.5" aria-label="Pendiente" />;
  return <Check className="w-4 h-4" aria-label="Enviado" />;
}
