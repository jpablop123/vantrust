"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, SendHorizontal } from "lucide-react";
import { enviarMensaje, tomarCliente, traerMensajes, type EstadoEnvio, type EstadoTomar, type EstadoTraer } from "@/app/panel/whatsapp/acciones";

/** Caja para escribir, como la de WhatsApp: Enter envía, Shift+Enter baja de línea. */
export default function Redactor({ target, bloqueado }: { target: string; bloqueado: boolean }) {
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

/** Botón "Tomar este cliente" de la bandeja compartida. */
export function TomarCliente({ target }: { target: string }) {
  const router = useRouter();
  const [estado, accion, enviando] = useActionState(async (p: EstadoTomar, f: FormData) => {
    const r = await tomarCliente(p, f);
    if (r?.ok) router.refresh();
    return r;
  }, undefined);
  return (
    <form action={accion} className="shrink-0 bg-[#f0f2f5] px-4 py-3 flex flex-col sm:flex-row items-center justify-center gap-3 text-center">
      <input type="hidden" name="target" value={target} />
      <p className="text-[15px] text-[#54656f]">
        {estado?.error ? <span className="text-red-700">{estado.error}</span> : "Nadie ha tomado este cliente. Tómalo para contestarle."}
      </p>
      <button
        type="submit"
        disabled={enviando}
        className="shrink-0 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold px-5 py-2.5 text-[15px] transition-colors disabled:opacity-60"
      >
        {enviando ? "Tomando…" : "Tomar este cliente"}
      </button>
    </form>
  );
}

/** Botón "Traer mensajes": pide a WATI lo nuevo sin esperar la revisión diaria. */
export function TraerMensajes() {
  const router = useRouter();
  const [estado, accion, trayendo] = useActionState<EstadoTraer>(async () => {
    const r = await traerMensajes();
    if (r?.ok) router.refresh();
    return r;
  }, undefined);
  return (
    <form action={accion} className="flex flex-col gap-1">
      <button
        type="submit"
        disabled={trayendo}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#00a884] px-3 py-2 text-sm font-semibold text-white hover:bg-[#008f72] disabled:opacity-60"
      >
        <RefreshCw className={`w-4 h-4 ${trayendo ? "animate-spin" : ""}`} aria-hidden="true" />
        {trayendo ? "Trayendo mensajes…" : "Traer mensajes de WhatsApp"}
      </button>
      {estado && (
        <p role="status" className={`text-xs ${estado.error ? "text-red-700" : "text-[#008069]"}`}>
          {estado.error ?? estado.ok}
        </p>
      )}
    </form>
  );
}
