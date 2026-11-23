import "server-only";
import { randomBytes } from "node:crypto";
import { getSupabase } from "@/lib/supabase";
import type { Miembro } from "@/lib/panel/sesion";
import { avisar, type Aviso } from "@/lib/avisos/cola";
import { registrarEvento } from "@/lib/panel/eventos";
import { registrarAuditoria } from "@/lib/panel/auditoria";

// Capa de negocio del admin: reasignar leads y administrar el equipo. Cada
// función vuelve a comprobar que quien la llama es admin (aunque la acción
// del panel ya lo haga): la regla vive aquí, no en la pantalla.

export type ResultadoAdmin = { ok?: string; error?: string; clave?: string };

/** Lo que el formulario manda, como texto. */
export type Campos = Record<string, string>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Toda acción de esta capa exige rol admin. */
function admin(yo: Miembro): { yo: Miembro; db: NonNullable<ReturnType<typeof getSupabase>> } | { error: string } {
  if (yo.rol !== "admin") return { error: "Solo el administrador puede hacer esto." };
  const db = getSupabase();
  if (!db) return { error: "El panel no está conectado a la base de datos." };
  return { yo, db };
}

/** 16 caracteres legibles (sin 0/O ni 1/l), para dictarla sin errores. */
function claveTemporal() {
  const alfabeto = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [...randomBytes(16)].map((b) => alfabeto[b % alfabeto.length]).join("");
}

/** Asesor que puede recibir leads: rol asesor y con acceso. */
async function asesorValido(db: NonNullable<ReturnType<typeof getSupabase>>, id: string) {
  if (!UUID.test(id)) return null;
  const { data } = await db.from("asesores").select("id, nombre, rol, acceso").eq("id", id).maybeSingle();
  return data && data.rol === "asesor" && data.acceso ? data : null;
}

// ── Reasignar ──────────────────────────────────────────────────────────────

export async function reasignarLead(yo: Miembro, form: Campos): Promise<ResultadoAdmin> {
  const a = admin(yo);
  if ("error" in a) return a;
  const leadId = String(form.leadId || "");
  const destino = await asesorValido(a.db, String(form.asesorId || ""));
  if (!destino) return { error: "Elige un asesor con acceso al panel." };
  if (!UUID.test(leadId)) return { error: "Lead no válido." };

  const { data: lead } = await a.db.from("leads").select("id, asignado_a").eq("id", leadId).maybeSingle();
  if (!lead) return { error: "No encontramos ese lead." };
  if (lead.asignado_a === destino.id) return { ok: "Ya era de ese asesor." };

  const { error } = await a.db
    .from("leads")
    .update({ asignado_a: destino.id, asignado_at: new Date().toISOString() })
    .eq("id", leadId);
  if (error) return { error: "No se pudo reasignar. Intenta de nuevo." };
  await registrarEvento({
    leadId,
    asesorId: a.yo.id,
    tipo: "reasignado",
    detalle: { de: lead.asignado_a, a: destino.id, a_nombre: destino.nombre },
  });
  await avisar([{ tipo: "avisar_asesor", leadId, datos: { asesorId: destino.id, reasignado: true } }]);
  return { ok: `Reasignado a ${destino.nombre}.` };
}

/**
 * Mueve todos los leads abiertos de un asesor a otro, o los reparte por
 * turnos entre los demás asesores activos (para vacaciones o salidas).
 */
export async function reasignarMasivo(yo: Miembro, form: Campos): Promise<ResultadoAdmin> {
  const a = admin(yo);
  if ("error" in a) return a;
  const de = String(form.de || "");
  const hacia = String(form.a || "");
  if (!UUID.test(de)) return { error: "Elige de quién se mueven los leads." };
  if (hacia === de) return { error: "Elige un asesor distinto." };

  let destinos: { id: string; nombre: string }[];
  if (hacia === "repartir") {
    const { data } = await a.db
      .from("asesores")
      .select("id, nombre")
      .eq("rol", "asesor")
      .eq("activo", true)
      .eq("acceso", true)
      .neq("id", de)
      .order("created_at");
    destinos = data ?? [];
    if (!destinos.length) return { error: "No hay otros asesores activos para repartir." };
  } else {
    const d = await asesorValido(a.db, hacia);
    if (!d) return { error: "Elige un asesor con acceso al panel." };
    destinos = [d];
  }

  // Una sola transacción en Postgres: se mueven todos (con su evento
  // "reasignado") o ninguno. Antes era un loop y si se cortaba quedaba a medias.
  const { data: reparto, error } = await a.db.rpc("reasignar_masivo", {
    p_de: de,
    p_destinos: destinos.map((d) => d.id),
    p_admin: a.yo.id,
  });
  if (error) {
    console.error("Reasignar masivo:", error.message);
    return { error: "No se pudo mover. Intenta de nuevo." };
  }
  const porDestino: Record<string, number> = {};
  for (const r of (reparto ?? []) as { asesor_id: string; cantidad: number }[]) porDestino[r.asesor_id] = r.cantidad;
  const total = Object.values(porDestino).reduce((n, x) => n + x, 0);
  if (!total) return { ok: "Ese asesor no tiene leads abiertos." };

  // Un solo aviso por asesor, no uno por lead.
  const { data: chats } = await a.db.from("asesores").select("id, telegram_chat_id").in("id", Object.keys(porDestino));
  await avisar(
    (chats ?? [])
      .filter((m) => m.telegram_chat_id)
      .map((m): Aviso => ({
        tipo: "telegram",
        datos: { html: `🔁 <b>Te pasaron ${porDestino[m.id]} leads</b>\nRevísalos en tu cola del panel.`, chatId: m.telegram_chat_id as string },
      }))
  );
  return { ok: `Movidos ${total} leads.` };
}

// ── Equipo ─────────────────────────────────────────────────────────────────

/** Siempre debe quedar al menos un admin con acceso. */
async function quedariaAdmin(db: NonNullable<ReturnType<typeof getSupabase>>, sinId: string) {
  const { count } = await db
    .from("asesores")
    .select("id", { count: "exact", head: true })
    .eq("rol", "admin")
    .eq("acceso", true)
    .neq("id", sinId);
  return (count ?? 0) > 0;
}

export async function crearMiembro(yo: Miembro, form: Campos): Promise<ResultadoAdmin> {
  const a = admin(yo);
  if ("error" in a) return a;
  const email = String(form.email || "").trim().toLowerCase();
  const nombre = String(form.nombre || "").trim().replace(/\s+/g, " ").slice(0, 80);
  const rol = form.rol === "admin" ? "admin" : "asesor";
  const telegram = String(form.telegram || "").trim().slice(0, 40) || null;
  if (!EMAIL.test(email)) return { error: "Escribe un correo válido." };
  if (nombre.length < 3) return { error: "Escribe el nombre completo." };

  const { data: existe } = await a.db.from("asesores").select("id").eq("email", email).maybeSingle();
  if (existe) return { error: "Ese correo ya está en el equipo." };

  const clave = claveTemporal();
  const { data: creado, error: errAuth } = await a.db.auth.admin.createUser({
    email,
    password: clave,
    email_confirm: true,
  });
  const yaTeniaCuenta = errAuth && /already|registered|exists/i.test(errAuth.message);
  if (errAuth && !yaTeniaCuenta) return { error: "No se pudo crear la cuenta." };

  const { data: nuevo, error } = await a.db
    .from("asesores")
    .insert({ email, nombre, rol, telegram_chat_id: telegram })
    .select("id")
    .single();
  if (error) {
    if (creado?.user) await a.db.auth.admin.deleteUser(creado.user.id);
    return { error: "No se pudo registrar en el equipo." };
  }
  // La contraseña temporal nunca va a la auditoría: solo si se generó.
  await registrarAuditoria(a.yo, {
    accion: "miembro_crear",
    objetoTipo: "miembro",
    objetoId: nuevo?.id ?? email,
    despues: { email, nombre, rol, telegram_chat_id: telegram, clave_temporal: !yaTeniaCuenta },
  });
  return yaTeniaCuenta
    ? { ok: `${nombre} ya tenía cuenta: entra con su contraseña de siempre.` }
    : { ok: `${nombre} quedó en el equipo. Pásale esta contraseña temporal:`, clave };
}

export async function actualizarMiembro(yo: Miembro, form: Campos): Promise<ResultadoAdmin> {
  const a = admin(yo);
  if ("error" in a) return a;
  const id = String(form.id || "");
  if (!UUID.test(id)) return { error: "Miembro no válido." };
  const nombre = String(form.nombre || "").trim().replace(/\s+/g, " ").slice(0, 80);
  const rol = form.rol === "admin" ? "admin" : "asesor";
  const telegram = String(form.telegram || "").trim().slice(0, 40) || null;
  if (nombre.length < 3) return { error: "Escribe el nombre completo." };
  if (rol === "asesor") {
    if (id === a.yo.id) return { error: "No puedes quitarte el rol de admin a ti mismo." };
    if (!(await quedariaAdmin(a.db, id))) return { error: "Debe quedar al menos un admin." };
  }
  const { data: antes } = await a.db.from("asesores").select("nombre, rol, telegram_chat_id").eq("id", id).maybeSingle();
  const despues = { nombre, rol, telegram_chat_id: telegram };
  const { error } = await a.db.from("asesores").update(despues).eq("id", id);
  if (error) return { error: "No se pudo guardar." };
  await registrarAuditoria(a.yo, { accion: "miembro_actualizar", objetoTipo: "miembro", objetoId: id, antes, despues });
  return { ok: "Guardado." };
}

/** Activa o desactiva la rotación ("activo") o la entrada al panel ("acceso"). */
export async function alternarMiembro(yo: Miembro, form: Campos): Promise<ResultadoAdmin> {
  const a = admin(yo);
  if ("error" in a) return a;
  const id = String(form.id || "");
  const campo = form.campo === "acceso" ? "acceso" : "activo";
  if (!UUID.test(id)) return { error: "Miembro no válido." };
  const { data: m } = await a.db.from("asesores").select("activo, acceso, rol").eq("id", id).maybeSingle();
  if (!m) return { error: "Miembro no válido." };
  const nuevo = !m[campo];
  if (campo === "acceso" && !nuevo) {
    if (id === a.yo.id) return { error: "No puedes quitarte el acceso a ti mismo." };
    if (m.rol === "admin" && !(await quedariaAdmin(a.db, id))) return { error: "Debe quedar al menos un admin." };
  }
  const { error } = await a.db.from("asesores").update({ [campo]: nuevo }).eq("id", id);
  if (error) return { error: "No se pudo guardar." };
  await registrarAuditoria(a.yo, {
    accion: "miembro_alternar",
    objetoTipo: "miembro",
    objetoId: id,
    antes: { [campo]: m[campo] },
    despues: { [campo]: nuevo },
  });
  return { ok: "Guardado." };
}

/** Nueva contraseña temporal para un miembro (se muestra una sola vez). */
export async function nuevaClaveTemporal(yo: Miembro, form: Campos): Promise<ResultadoAdmin> {
  const a = admin(yo);
  if ("error" in a) return a;
  const id = String(form.id || "");
  if (!UUID.test(id)) return { error: "Miembro no válido." };
  const { data: m } = await a.db.from("asesores").select("email, nombre").eq("id", id).maybeSingle();
  if (!m) return { error: "Miembro no válido." };

  // La API de admin no busca por correo: se recorre la lista de cuentas.
  let userId: string | null = null;
  for (let page = 1; page <= 20 && !userId; page++) {
    const { data } = await a.db.auth.admin.listUsers({ page, perPage: 200 });
    userId = data?.users.find((u) => u.email?.toLowerCase() === m.email)?.id ?? null;
    if (!data || data.users.length < 200) break;
  }
  if (!userId) return { error: "Ese miembro no tiene cuenta de acceso todavía." };
  const clave = claveTemporal();
  const { error } = await a.db.auth.admin.updateUserById(userId, { password: clave });
  if (error) return { error: "No se pudo cambiar la contraseña." };
  // Solo que se generó: la contraseña no se guarda en ningún lado.
  await registrarAuditoria(a.yo, {
    accion: "miembro_clave_temporal",
    objetoTipo: "miembro",
    objetoId: id,
    despues: { email: m.email, clave_temporal: true },
  });
  return { ok: `Nueva contraseña temporal para ${m.nombre}:`, clave };
}
