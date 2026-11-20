"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { SendHorizontal } from "lucide-react";
import { enviarMensaje, type EstadoEnvio } from "@/app/panel/whatsapp/acciones";

/** Caja para escribir, como la de WhatsApp: Enter envía, Shift+Enter baja de línea. */
export default function Redactor({ target, telefono, bloqueado }: { target: string; telefono: string; bloqueado: boolean }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [estado, accion, enviando] = useActionState(async (p: EstadoEnvio, f: FormData) => {
    const r = await enviarMensaje(p, f);
    if (r?.ok) {
      form.current?.reset();
      router.refresh();
    }
    return r;
  }, undefined);

  return (
    <form ref={form} action={accion} className="shrink-0 bg-[#f0f2f5] px-3 sm:px-4 py-2.5">
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="telefono" value={telefono} />
      {estado?.error && (
        <p role="alert" className="mb-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-800">
          {estado.error}
        </p>
      )}
      <div className="flex items-end gap-2">
        <label className="flex-1">
          <span className="sr-only">Mensaje</span>
          <textarea
            name="texto"
            rows={1}
            disabled={bloqueado || enviando}
            placeholder={bloqueado ? "Ventana de 24 h cerrada: usa una plantilla" : "Escribe un mensaje"}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                form.current?.requestSubmit();
              }
            }}
            className="block w-full resize-none rounded-lg bg-white px-4 py-2.5 text-[15px] text-[#111b21] placeholder-[#667781] outline-none max-h-40 field-sizing-content disabled:bg-white/60 disabled:cursor-not-allowed"
          />
        </label>
        <button
          type="submit"
          disabled={bloqueado || enviando}
          aria-label="Enviar"
          className="shrink-0 w-11 h-11 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center transition-colors disabled:bg-[#00a884]/40"
        >
          <SendHorizontal className="w-5 h-5" />
        </button>
      </div>
    </form>
  );
}

/** Vuelve a pedir los datos cada cierto tiempo, mientras la pestaña está visible. */
export function Refrescar({ cada = 15_000 }: { cada?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, cada);
    return () => clearInterval(t);
  }, [router, cada]);
  return null;
}
