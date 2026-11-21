"use server";

import { revalidatePath } from "next/cache";
import { getSupabase } from "@/lib/supabase";
import { miembroActual } from "@/lib/panel/sesion";
import { RAMOS_CANONICOS } from "@/lib/panel/etiquetas";
import { INSURERS } from "@/lib/site";

export type EstadoComision = { ok?: string; error?: string } | undefined;

/**
 * Guarda el % de una aseguradora (ramo vacío = general). % vacío = se borra.
 * Solo admin, verificado aquí y no en la interfaz.
 */
export async function guardarComision(_: EstadoComision, form: FormData): Promise<EstadoComision> {
  const s = await miembroActual();
  if (!s.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
  if (s.miembro.rol !== "admin") return { error: "Solo el administrador puede hacer esto." };
  const db = getSupabase();
  if (!db) return { error: "El panel no está conectado a la base de datos." };

  const aseguradora = String(form.get("aseguradora") || "");
  if (!(INSURERS as readonly string[]).includes(aseguradora)) return { error: "Aseguradora no válida." };
  const ramoTxt = String(form.get("ramo") || "");
  if (ramoTxt && !(RAMOS_CANONICOS as readonly string[]).includes(ramoTxt)) return { error: "Ramo no válido." };
  const ramo = ramoTxt || null;

  // Borrar la fila que corresponde (general o del ramo).
  const borrar = () => {
    const q = db.from("comisiones").delete().eq("aseguradora", aseguradora);
    return ramo ? q.eq("ramo", ramo) : q.is("ramo", null);
  };

  const txt = String(form.get("porcentaje") ?? "").trim().replace(",", ".").replace("%", "");
  if (!txt) {
    const { error } = await borrar();
    if (error) return { error: "No se pudo borrar." };
    revalidatePath("/panel/comisiones");
    revalidatePath("/panel/metricas");
    return { ok: "Borrado." };
  }
  const porcentaje = Number(txt);
  if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) {
    return { error: "Escribe un porcentaje entre 0 y 100." };
  }

  // Reemplaza: el índice único usa coalesce(ramo, ''), que upsert no sabe usar.
  const { error: errBorrar } = await borrar();
  if (errBorrar) return { error: "No se pudo guardar." };
  const { error } = await db.from("comisiones").insert({ aseguradora, ramo, porcentaje: Math.round(porcentaje * 100) / 100 });
  if (error) return { error: "No se pudo guardar." };
  revalidatePath("/panel/comisiones");
  revalidatePath("/panel/metricas");
  return { ok: "Guardado." };
}
