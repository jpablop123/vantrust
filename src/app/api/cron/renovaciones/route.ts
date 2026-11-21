import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { enviarTelegram, telegramConfigurado } from "@/lib/telegram";
import { escapeHtml } from "@/lib/email-templates";
import { DIAS_AVISO, RAMO_RENOVACION_LABEL, diasHasta } from "@/lib/renovaciones";
import { etiquetaRamo } from "@/lib/panel/etiquetas";
import { procesarCartera } from "@/lib/panel/cartera";

// Cron diario (vercel.json, 8:00 a. m. Colombia). Vercel firma la llamada con
// CRON_SECRET.
//  1. Las renovaciones que vencen en los próximos 30 días entran al panel como
//     leads (al mismo asesor que vendió, si sigue activo).
//  2. Las ventas de hace 30 días generan un lead de venta cruzada.
//  3. Resumen de renovaciones al grupo de Telegram, si está configurado.

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!getSupabase()) {
    return NextResponse.json({ error: "Falta Supabase" }, { status: 503 });
  }

  let resultado;
  try {
    resultado = await procesarCartera();
  } catch (e) {
    console.error("Cron cartera:", e);
    return NextResponse.json({ error: "Error de base de datos" }, { status: 500 });
  }
  const { renovaciones, cruzadas } = resultado;

  if (renovaciones.length && telegramConfigurado()) {
    const bloques = renovaciones.map((r) => {
      const dias = diasHasta(r.vence);
      return [
        `${dias <= 7 ? "🔴" : "🟠"} <b>${escapeHtml(r.nombre)}</b> · vence en ${dias} día${dias === 1 ? "" : "s"} (${r.vence})`,
        `📱 ${r.telefono} · <a href="https://wa.me/57${r.telefono}">WhatsApp</a>`,
        `🛡️ ${escapeHtml(RAMO_RENOVACION_LABEL[r.ramo] || etiquetaRamo(r.ramo))}${
          r.aseguradora ? ` con ${escapeHtml(r.aseguradora)}` : ""
        }${r.placa ? ` · 🚗 ${r.placa}` : ""}`,
      ].join("\n");
    });
    const mensaje = [
      `📅 <b>Renovaciones por contactar</b> · ${renovaciones.length} vence${renovaciones.length === 1 ? "" : "n"} en los próximos ${DIAS_AVISO} días`,
      "Ya están en el panel, asignadas.",
      "",
      bloques.join("\n\n"),
    ].join("\n");
    // Los leads ya se crearon: si Telegram falla, solo se pierde el resumen.
    await enviarTelegram(mensaje).catch((e) => console.error("Cron renovaciones Telegram:", e));
  }

  return NextResponse.json({ renovaciones: renovaciones.length, cruzadas });
}
