import { NextRequest, NextResponse, after } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sincronizarWhatsApp } from "@/lib/panel/whatsapp-sync";

// Webhook de WATI (eventos "message", "newContactMessageReceived" y estados).
// WATI no firma sus llamadas, así que la URL lleva un secreto:
//   https://<sitio>/api/wati/webhook?clave=<WATI_WEBHOOK_SECRET>
// No se confía en el contenido del aviso: solo dispara la sincronización,
// que lee los datos directo de la API de WATI.

function claveValida(clave: string | null): boolean {
  const secreto = process.env.WATI_WEBHOOK_SECRET || "";
  if (!secreto || !clave || clave.length !== secreto.length) return false;
  return timingSafeEqual(Buffer.from(clave), Buffer.from(secreto));
}

export async function POST(req: NextRequest) {
  if (!claveValida(req.nextUrl.searchParams.get("clave"))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  // Responder rápido (WATI reintenta si tarda) y sincronizar después.
  after(() => sincronizarWhatsApp(2_000).catch((e) => console.error("webhook whatsapp:", e)));
  return NextResponse.json({ ok: true });
}
