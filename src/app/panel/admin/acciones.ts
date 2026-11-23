"use server";

import { revalidatePath } from "next/cache";
import { miembroActual } from "@/lib/panel/sesion";
import * as admin from "@/lib/panel/administracion";

// Capa de presentación del admin: sesión, formulario y refrescar pantallas.
// Las reglas viven en src/lib/panel/administracion.ts.

export type EstadoAdmin = admin.ResultadoAdmin | undefined;

const campos = (form: FormData): admin.Campos =>
  Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as admin.Campos;

function accion(fn: (yo: Parameters<typeof admin.reasignarLead>[0], f: admin.Campos) => Promise<admin.ResultadoAdmin>, rutas: string[]) {
  return async (form: FormData): Promise<EstadoAdmin> => {
    const r = await miembroActual();
    if (!r.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
    const res = await fn(r.miembro, campos(form));
    if (res.ok) rutas.forEach((p) => revalidatePath(p));
    return res;
  };
}

const LEADS = ["/panel", "/panel/equipo"];
const EQUIPO = ["/panel/equipo"];

export async function reasignarLead(_: EstadoAdmin, form: FormData) {
  return accion(admin.reasignarLead, LEADS)(form);
}
export async function reasignarMasivo(_: EstadoAdmin, form: FormData) {
  return accion(admin.reasignarMasivo, LEADS)(form);
}
export async function crearMiembro(_: EstadoAdmin, form: FormData) {
  return accion(admin.crearMiembro, EQUIPO)(form);
}
export async function actualizarMiembro(_: EstadoAdmin, form: FormData) {
  return accion(admin.actualizarMiembro, EQUIPO)(form);
}
export async function alternarMiembro(_: EstadoAdmin, form: FormData) {
  return accion(admin.alternarMiembro, EQUIPO)(form);
}
export async function nuevaClaveTemporal(_: EstadoAdmin, form: FormData) {
  return accion(admin.nuevaClaveTemporal, [])(form);
}
