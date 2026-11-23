"use server";

import { revalidatePath } from "next/cache";
import { miembroActual } from "@/lib/panel/sesion";
import { guardarPorcentaje } from "@/lib/panel/comisiones";

export type EstadoComision = { ok?: string; error?: string } | undefined;

/** Guarda el % de comisión. Las reglas viven en src/lib/panel/comisiones.ts. */
export async function guardarComision(_: EstadoComision, form: FormData): Promise<EstadoComision> {
  const s = await miembroActual();
  if (!s.ok) return { error: "Tu sesión venció. Vuelve a entrar." };
  const r = await guardarPorcentaje(s.miembro, {
    aseguradora: String(form.get("aseguradora") ?? ""),
    ramo: String(form.get("ramo") ?? ""),
    porcentaje: String(form.get("porcentaje") ?? ""),
  });
  if (r.ok) {
    revalidatePath("/panel/comisiones");
    revalidatePath("/panel/metricas");
  }
  return r;
}
