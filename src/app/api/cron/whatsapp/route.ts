import { NextRequest, NextResponse } from "next/server";
import { cronAutorizado } from "@/lib/cron-auth";
import { esLimiteWati, sincronizarWhatsApp } from "@/lib/panel/whatsapp-sync";
import { alertarAdmin } from "@/lib/alertas";

// Cada minuto (pg_cron en Supabase, como leads-sin-atender): guarda los
// mensajes nuevos de WATI, crea los leads de quien escribe y marca los
// contactados. Así nada se pierde aunque nadie tenga el panel abierto.
// Protegido con CRON_SECRET.

export async function GET(req: NextRequest) {
  if (!cronAutorizado(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    return NextResponse.json(await sincronizarWhatsApp(0));
  } catch (e) {
    // Límite de WATI: ya avisado una vez al día y en pausa; no es una falla nueva.
    if (esLimiteWati(e)) return NextResponse.json({ limiteWati: true });
    console.error("cron whatsapp:", e);
    await alertarAdmin("Proceso de WhatsApp (respaldo)", e);
    return NextResponse.json({ error: "Error sincronizando WhatsApp" }, { status: 500 });
  }
}
