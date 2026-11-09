"use client";

import { useActionState, useState } from "react";
import { BellOff, BellRing, CircleAlert, Clock, Copy, Inbox, KeyRound, MoreHorizontal, Pencil, ShieldCheck, Trophy, UserPlus, X } from "lucide-react";
import {
  actualizarMiembro,
  alternarMiembro,
  crearMiembro,
  nuevaClaveTemporal,
  type EstadoAdmin,
} from "@/app/panel/admin/acciones";
import type { CargaAsesor, MiembroEquipo } from "@/lib/panel/leads";
import { colorAsesor, inicialesAsesor } from "@/lib/panel/colores-asesor";
import { SelectorCampo } from "@/components/panel/Selector";

const ROLES = [{ valor: "asesor", texto: "Asesor" }, { valor: "admin", texto: "Administrador" }];

const control = "w-full px-3 py-2.5 rounded-xl border border-primary/15 bg-white text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25";

/** Mensaje de resultado; si trae contraseña temporal, la muestra para copiarla. */
function Resultado({ estado }: { estado: EstadoAdmin }) {
  const [copiada, setCopiada] = useState(false);
  if (!estado) return null;
  if (estado.error) return <p role="alert" className="text-sm text-red-700">{estado.error}</p>;
  return (
    <div className="text-sm text-green-800">
      <p>{estado.ok}</p>
      {estado.clave && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="px-3 py-2 rounded-lg bg-primary text-accent font-mono text-base tracking-wider select-all">{estado.clave}</code>
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(estado.clave!).then(() => setCopiada(true))}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-primary/15 text-primary font-semibold"
          >
            <Copy className="w-4 h-4" /> {copiada ? "Copiada" : "Copiar"}
          </button>
          <span className="text-xs text-muted">Se muestra solo esta vez.</span>
        </div>
      )}
    </div>
  );
}

function NuevoMiembro() {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, enviando] = useActionState(crearMiembro, undefined);
  if (!abierto)
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex items-center gap-2 bg-accent hover:bg-accent-light text-primary font-bold px-5 py-2.5 rounded-xl shadow-sm transition-colors"
      >
        <UserPlus className="w-5 h-5" /> Agregar al equipo
      </button>
    );
  return (
    <form action={accion} className="w-full bg-white border-2 border-accent/50 rounded-2xl p-5 space-y-3 shadow-lg shadow-primary/5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-primary flex items-center gap-2"><UserPlus className="w-5 h-5 text-accent-dark" /> Agregar al equipo</h2>
        <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="w-8 h-8 rounded-full hover:bg-primary/5 flex items-center justify-center text-primary/50">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <input name="nombre" required placeholder="Nombre completo" aria-label="Nombre completo" className={control} />
        <input name="email" type="email" required placeholder="correo@vantrust.com.co" aria-label="Correo" className={control} />
        <SelectorCampo name="rol" etiqueta="Rol" inicial="asesor" opciones={ROLES} />
        <input name="telegram" placeholder="Chat de Telegram (opcional)" aria-label="Chat de Telegram" className={control} />
      </div>
      <button type="submit" disabled={enviando} className="bg-primary hover:bg-primary-light text-white font-bold px-5 py-2.5 rounded-xl disabled:opacity-60">
        {enviando ? "Creando…" : "Crear y generar contraseña"}
      </button>
      <Resultado estado={estado} />
    </form>
  );
}

/** Interruptor de "recibe leads" (rotación). */
function Rotacion({ m }: { m: MiembroEquipo }) {
  const [estado, alternar, enviando] = useActionState(alternarMiembro, undefined);
  const on = m.activo && m.acceso;
  return (
    <form action={alternar} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={m.id} />
      <input type="hidden" name="campo" value="activo" />
      <button
        type="submit"
        role="switch"
        aria-checked={on}
        disabled={enviando || !m.acceso}
        title={on ? "Sacar de la rotación" : "Volver a la rotación"}
        className="group inline-flex items-center gap-2 text-xs font-bold disabled:opacity-50"
      >
        <span className={on ? "text-emerald-700" : "text-primary/45"}>{on ? "Recibe leads" : "Fuera de rotación"}</span>
        <span className={`relative w-10 h-6 rounded-full transition-colors ${on ? "bg-emerald-500" : "bg-primary/15"}`}>
          <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
        </span>
      </button>
      {estado?.error && <p role="alert" className="text-xs text-red-700">{estado.error}</p>}
    </form>
  );
}

/** Acciones menos frecuentes en un menú: contraseña y acceso. */
function MenuMas({ m, soyYo }: { m: MiembroEquipo; soyYo: boolean }) {
  const [estadoAlt, alternar] = useActionState(alternarMiembro, undefined);
  const [estadoClave, clave, generando] = useActionState(nuevaClaveTemporal, undefined);
  const item = "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-left hover:bg-primary/5";
  return (
    <>
      <details className="relative">
        <summary
          aria-label="Más acciones"
          title="Más acciones"
          className="list-none cursor-pointer w-9 h-9 rounded-lg border border-primary/15 flex items-center justify-center text-primary/70 hover:border-accent/50 [&::-webkit-details-marker]:hidden"
        >
          <MoreHorizontal className="w-4 h-4" />
        </summary>
        <div className="absolute right-0 z-20 mt-1 w-56 rounded-xl bg-white border border-primary/10 shadow-xl p-1.5">
          <form action={clave} onSubmit={(e) => { if (!confirm(`¿Generar una contraseña nueva para ${m.nombre}? La actual deja de funcionar.`)) e.preventDefault(); }}>
            <input type="hidden" name="id" value={m.id} />
            <button type="submit" disabled={generando} className={`${item} text-primary/80`}>
              <KeyRound className="w-4 h-4" /> Contraseña nueva
            </button>
          </form>
          {!soyYo && (
            <form action={alternar} onSubmit={(e) => { if (m.acceso && !confirm(`¿Quitarle el acceso al panel a ${m.nombre}?`)) e.preventDefault(); }}>
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="campo" value="acceso" />
              <button type="submit" className={`${item} ${m.acceso ? "text-red-700 hover:bg-red-50" : "text-primary/80"}`}>
                <ShieldCheck className="w-4 h-4" /> {m.acceso ? "Quitar acceso" : "Devolver acceso"}
              </button>
            </form>
          )}
        </div>
      </details>
      <div className="basis-full space-y-1 empty:hidden">
        <Resultado estado={estadoAlt} />
        <Resultado estado={estadoClave} />
      </div>
    </>
  );
}

function Editar({ m, onListo }: { m: MiembroEquipo; onListo: () => void }) {
  const [estado, accion, enviando] = useActionState(async (p: EstadoAdmin, f: FormData) => {
    const r = await actualizarMiembro(p, f);
    if (r?.ok) onListo();
    return r;
  }, undefined);
  return (
    <form action={accion} className="space-y-3">
      <input type="hidden" name="id" value={m.id} />
      <div className="grid sm:grid-cols-3 gap-2">
        <input name="nombre" defaultValue={m.nombre} required aria-label="Nombre" className={control} />
        <SelectorCampo name="rol" etiqueta="Rol" inicial={m.rol} opciones={ROLES} />
        <input name="telegram" defaultValue={m.telegram_chat_id ?? ""} placeholder="Chat de Telegram" aria-label="Chat de Telegram" className={control} />
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={enviando} className="bg-primary text-white font-bold px-4 py-2 rounded-lg text-sm">Guardar</button>
        <button type="button" onClick={onListo} className="text-sm text-primary/60 px-2">Cancelar</button>
      </div>
      <Resultado estado={estado} />
    </form>
  );
}

function Encabezado({ m, soyYo, grande = false }: { m: MiembroEquipo; soyYo: boolean; grande?: boolean }) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <span
        aria-hidden="true"
        className={`shrink-0 rounded-full flex items-center justify-center font-bold ${grande ? "w-14 h-14 text-lg" : "w-11 h-11 text-sm"} ${
          m.rol === "admin" ? "bg-primary text-accent" : colorAsesor(m.id)
        }`}
      >
        {inicialesAsesor(m.nombre)}
      </span>
      <div className="min-w-0">
        <p className="font-bold text-primary truncate">
          {m.nombre} {soyYo && <span className="text-xs font-semibold text-accent-dark">(tú)</span>}
        </p>
        <p className="text-sm text-muted truncate">{m.email}</p>
      </div>
    </div>
  );
}

function ChipTelegram({ m }: { m: MiembroEquipo }) {
  return m.telegram_chat_id ? (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 bg-sky-50 rounded-full px-2.5 py-1">
      <BellRing className="w-3.5 h-3.5" aria-hidden="true" /> Avisos por Telegram
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary/50 bg-primary/[0.05] rounded-full px-2.5 py-1">
      <BellOff className="w-3.5 h-3.5" aria-hidden="true" /> Sin Telegram
    </span>
  );
}

function BotonEditar({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-primary/15 text-sm font-semibold text-primary/80 hover:border-accent/50"
    >
      <Pencil className="w-3.5 h-3.5" /> Editar
    </button>
  );
}

/** Tarjeta de asesor: su carga de hoy y los ganados del último mes. */
function TarjetaAsesor({ m, c, soyYo, maxAbiertos }: { m: MiembroEquipo; c?: CargaAsesor; soyYo: boolean; maxAbiertos: number }) {
  const [editando, setEditando] = useState(false);
  const datos = [
    { icono: Inbox, n: c?.abiertos ?? m.abiertos, texto: "abiertos", alerta: "" },
    { icono: CircleAlert, n: c?.sinContactar ?? 0, texto: "sin contactar", alerta: "text-red-700" },
    { icono: Clock, n: c?.atrasados ?? 0, texto: "atrasados", alerta: "text-orange-700" },
    { icono: Trophy, n: c?.ganados30 ?? 0, texto: "ganados 30 d", alerta: "text-emerald-700" },
  ];
  const abiertos = c?.abiertos ?? m.abiertos;
  return (
    <li className={`min-w-0 rounded-2xl border bg-white p-5 transition-shadow hover:shadow-md ${m.acceso ? "border-primary/10" : "border-dashed border-primary/20 opacity-70"}`}>
      {editando ? (
        <Editar m={m} onListo={() => setEditando(false)} />
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <Encabezado m={m} soyYo={soyYo} grande />
            <Rotacion m={m} />
          </div>

          <div className="mt-5">
            <div className="flex items-baseline justify-between text-xs text-muted mb-1.5">
              <span>Carga actual</span>
              <span className="tabular-nums">{abiertos} abiertos</span>
            </div>
            <div className="h-2 rounded-full bg-primary/[0.06] overflow-hidden" aria-hidden="true">
              <div className="h-full rounded-full bg-accent" style={{ width: `${maxAbiertos ? (abiertos / maxAbiertos) * 100 : 0}%` }} />
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {datos.map(({ icono: Icono, n, texto, alerta }) => (
              <div key={texto} className="rounded-xl bg-background/60 px-2 py-2.5 text-center flex flex-col-reverse">
                <dt className="text-[11px] text-muted leading-tight mt-0.5 flex items-center justify-center gap-1">
                  <Icono className="w-3 h-3 shrink-0" aria-hidden="true" /> {texto}
                </dt>
                <dd className={`text-xl font-bold tabular-nums ${n && alerta ? alerta : "text-primary"}`}>{n}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 pt-4 border-t border-primary/[0.07] flex flex-wrap items-center gap-2">
            <ChipTelegram m={m} />
            {!m.acceso && <span className="text-xs font-semibold text-red-700 bg-red-50 rounded-full px-2.5 py-1">Sin acceso</span>}
            <span className="ml-auto" />
            <BotonEditar onClick={() => setEditando(true)} />
            <MenuMas m={m} soyYo={soyYo} />
          </div>
        </>
      )}
    </li>
  );
}

function TarjetaAdmin({ m, soyYo }: { m: MiembroEquipo; soyYo: boolean }) {
  const [editando, setEditando] = useState(false);
  return (
    <li className={`rounded-2xl border bg-white p-4 ${m.acceso ? "border-primary/10" : "border-dashed border-primary/20 opacity-70"}`}>
      {editando ? (
        <Editar m={m} onListo={() => setEditando(false)} />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]"><Encabezado m={m} soyYo={soyYo} /></div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-white bg-primary rounded-full px-2.5 py-1">
            <ShieldCheck className="w-3.5 h-3.5 text-accent" aria-hidden="true" /> Administrador
          </span>
          <ChipTelegram m={m} />
          <BotonEditar onClick={() => setEditando(true)} />
          <MenuMas m={m} soyYo={soyYo} />
        </div>
      )}
    </li>
  );
}

export default function EquipoCliente({
  miembros,
  yo,
  carga,
}: {
  miembros: MiembroEquipo[];
  yo: string;
  carga: Record<string, CargaAsesor>;
}) {
  const asesores = miembros
    .filter((m) => m.rol === "asesor")
    .sort((a, b) => Number(b.acceso) - Number(a.acceso) || (carga[b.id]?.abiertos ?? 0) - (carga[a.id]?.abiertos ?? 0));
  const admins = miembros.filter((m) => m.rol === "admin");
  const maxAbiertos = Math.max(1, ...asesores.map((m) => carga[m.id]?.abiertos ?? m.abiertos));

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-primary">Asesores</h2>
            <p className="text-sm text-muted">Cuánto tiene cada uno ahora y cuánto ha cerrado en los últimos 30 días.</p>
          </div>
          <NuevoMiembro />
        </div>
        {asesores.length ? (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {asesores.map((m) => (
              <TarjetaAsesor key={m.id} m={m} c={carga[m.id]} soyYo={m.id === yo} maxAbiertos={maxAbiertos} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted bg-white border border-dashed border-primary/15 rounded-2xl p-6">Todavía no hay asesores.</p>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-primary">Administradores</h2>
          <p className="text-sm text-muted">Ven todos los leads, las métricas y este equipo. No reciben leads en la rotación.</p>
        </div>
        <ul className="grid grid-cols-1 gap-3">
          {admins.map((m) => <TarjetaAdmin key={m.id} m={m} soyYo={m.id === yo} />)}
        </ul>
      </section>
    </div>
  );
}
