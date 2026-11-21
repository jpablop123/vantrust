import { NextRequest, NextResponse } from "next/server";
import { sincronizarWhatsApp } from "@/lib/panel/whatsapp-sync";
import { alertarAdmin } from "@/lib/alertas";

// Cada minuto (pg_cron en Supabase, como leads-sin-atender): guarda los
// mensajes nuevos de WATI, crea los leads de quien escribe y marca los
// contactados. Así nada se pierde aunque nadie tenga el panel abierto.
// Protegido con CRON_SECRET.

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    return NextResponse.json(await sincronizarWhatsApp(0));
  } catch (e) {
    console.error("cron whatsapp:", e);
    await alertarAdmin("Proceso de WhatsApp (cada minuto)", e);
    return NextResponse.json({ error: "Error sincronizando WhatsApp" }, { status: 500 });
  }
}
