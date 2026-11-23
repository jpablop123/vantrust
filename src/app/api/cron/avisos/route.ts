import { NextRequest, NextResponse } from "next/server";
import { procesarAvisos } from "@/lib/avisos/cola";
import { alertarAdmin } from "@/lib/alertas";

// Reintenta los avisos que fallaron (Telegram, correo, Meta, asignación…).
// Cada minuto con pg_cron en Supabase, como los demás procesos. Además la cola
// se revisa sola cada vez que alguien abre el panel. Protegido con CRON_SECRET.

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    return NextResponse.json(await procesarAvisos());
  } catch (e) {
    console.error("cron avisos:", e);
    await alertarAdmin("Cola de avisos", e);
    return NextResponse.json({ error: "Error procesando avisos" }, { status: 500 });
  }
}
