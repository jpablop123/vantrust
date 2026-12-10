import { NextRequest, NextResponse, after } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { guardarDesdeWebhook, type AvisoWati } from "@/lib/panel/whatsapp-sync";
import { alertarAdmin } from "@/lib/alertas";

// Webhook de WATI (eventos "message", "newContactMessageReceived" y estados).
// WATI no firma sus llamadas, así que la URL lleva un secreto:
//   https://<sitio>/api/wati/webhook?clave=<WATI_WEBHOOK_SECRET>
// El aviso trae el mensaje y se guarda tal cual, sin llamar a la API de WATI
// (su cupo es mensual y se agotó revisando cada minuto). La clave de la URL es
// lo que garantiza que el aviso viene de WATI.

function claveValida(clave: string | null): boolean {
  const secreto = process.env.WATI_WEBHOOK_SECRET || "";
  if (!secreto || !clave || clave.length !== secreto.length) return false;
  return timingSafeEqual(Buffer.from(clave), Buffer.from(secreto));
}

export async function POST(req: NextRequest) {
  if (!claveValida(req.nextUrl.searchParams.get("clave"))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const aviso = (await req.json().catch(() => null)) as AvisoWati | null;
  if (!aviso || typeof aviso !== "object") return NextResponse.json({ ok: true, ignorado: true });
  // Responder rápido (WATI reintenta si tarda) y guardar después.
  after(() =>
    guardarDesdeWebhook(aviso).catch(async (e) => {
      console.error("webhook whatsapp:", e);
      await alertarAdmin("WhatsApp: no se pudo guardar un aviso de WATI", e);
    })
  );
  return NextResponse.json({ ok: true });
}
