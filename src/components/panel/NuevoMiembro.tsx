"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Copy, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import { crearMiembro } from "@/app/panel/admin/acciones";

type Rol = "asesor" | "admin";
type Paso = "datos" | "revisar" | "listo";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VACIO = { nombre: "", email: "", rol: "asesor" as Rol, telegram: "" };

const ROLES: { valor: Rol; titulo: string; detalle: string; Icono: typeof Users }[] = [
  { valor: "asesor", titulo: "Asesor", detalle: "Recibe leads por turno y ve solo los suyos.", Icono: Users },
  { valor: "admin", titulo: "Administrador", detalle: "Ve todos los leads, las métricas y el equipo. No recibe leads.", Icono: ShieldCheck },
];

const campo =
  "w-full px-3.5 py-2.5 rounded-xl border bg-white text-[15px] text-primary outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/25";

/**
 * Agregar a alguien al equipo en dos pasos: datos → revisar y confirmar.
 * Nada se crea con un solo toque, y el navegador no autocompleta los campos.
 */
export default function NuevoMiembro() {
  // /panel/equipo?agregar=1 (desde "Agregar asesor" en Leads) lo abre de una vez.
  const [abierto, setAbierto] = useState(useSearchParams().get("agregar") === "1");
  const [paso, setPaso] = useState<Paso>("datos");
  const [d, setD] = useState(VACIO);
  const [errores, setErrores] = useState<Partial<Record<"nombre" | "email" | "general", string>>>({});
  const [clave, setClave] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const [copiado, setCopiado] = useState<"" | "clave" | "mensaje">("");
  const [enviando, iniciar] = useTransition();

  const reiniciar = () => {
    setPaso("datos");
    setD(VACIO);
    setErrores({});
    setClave(null);
    setAviso("");
    setCopiado("");
  };
  const cerrar = () => {
    if (enviando) return;
    setAbierto(false);
    reiniciar();
  };

  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    document.addEventListener("keydown", tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = antes;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, enviando]);

  const revisar = () => {
    const nombre = d.nombre.trim().replace(/\s+/g, " ");
    const email = d.email.trim().toLowerCase();
    const e: typeof errores = {};
    if (nombre.length < 3 || !nombre.includes(" ")) e.nombre = "Escribe nombre y apellido.";
    if (!EMAIL.test(email)) e.email = "Escribe un correo válido.";
    setErrores(e);
    if (Object.keys(e).length) return;
    setD({ ...d, nombre, email });
    setPaso("revisar");
  };

  const crear = () => {
    const f = new FormData();
    f.set("nombre", d.nombre);
    f.set("email", d.email);
    f.set("rol", d.rol);
    if (d.telegram.trim()) f.set("telegram", d.telegram.trim());
    iniciar(async () => {
      const r = await crearMiembro(undefined, f);
      if (r?.error) {
        setErrores({ general: r.error });
        setPaso("datos");
        return;
      }
      setClave(r?.clave ?? null);
      setAviso(r?.ok ?? "");
      setPaso("listo");
    });
  };

  const primerNombre = d.nombre.split(" ")[0];
  const mensaje = clave
    ? `Hola ${primerNombre}, ya tienes acceso al panel de VanTrust.\n\nEntra en ${typeof window !== "undefined" ? window.location.origin : ""}/panel/login\nCorreo: ${d.email}\nContraseña temporal: ${clave}\n\nApenas entres, cámbiala.`
    : "";
  const copiar = (que: "clave" | "mensaje") =>
    navigator.clipboard.writeText(que === "clave" ? clave ?? "" : mensaje).then(() => setCopiado(que));
  const rolElegido = ROLES.find((r) => r.valor === d.rol)!;

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex items-center gap-2 bg-accent hover:bg-accent-light text-primary font-bold px-5 py-2.5 rounded-xl shadow-sm transition-colors"
      >
        <UserPlus className="w-5 h-5" /> Agregar asesor
      </button>

      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <button type="button" aria-label="Cerrar" onClick={cerrar} className="absolute inset-0 bg-primary/50 backdrop-blur-[2px] cursor-default" />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="nuevo-miembro-titulo"
              className="relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto"
            >
              {/* Encabezado con los pasos */}
              <div className="flex items-start justify-between gap-3 px-6 pt-6">
                <div>
                  <h2 id="nuevo-miembro-titulo" className="text-xl font-bold text-primary">
                    {paso === "listo" ? "Listo" : "Agregar al equipo"}
                  </h2>
                  {paso !== "listo" && (
                    <ol className="mt-2 flex items-center gap-2 text-xs font-semibold" aria-label="Pasos">
                      {(["datos", "revisar"] as const).map((p, i) => (
                        <li key={p} className={`flex items-center gap-1.5 ${paso === p ? "text-primary" : "text-primary/35"}`}>
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${paso === p ? "bg-primary text-accent" : "bg-primary/10"}`}>
                            {i + 1}
                          </span>
                          {p === "datos" ? "Datos" : "Revisar y crear"}
                          {i === 0 && <span className="w-6 h-px bg-primary/15 ml-1" aria-hidden="true" />}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
                <button type="button" onClick={cerrar} aria-label="Cerrar" className="shrink-0 w-9 h-9 -mr-2 rounded-full hover:bg-primary/5 flex items-center justify-center text-primary/50">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {paso === "datos" && (
                <form
                  autoComplete="off"
                  onSubmit={(e) => {
                    e.preventDefault();
                    revisar();
                  }}
                  className="px-6 pt-5 pb-6 space-y-4"
                  noValidate
                >
                  {errores.general && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-xl px-3.5 py-2.5">{errores.general}</p>}
                  <div>
                    <label htmlFor="nm-nombre" className="block text-sm font-semibold text-primary mb-1.5">Nombre y apellido</label>
                    <input
                      id="nm-nombre"
                      name="nm-nombre"
                      autoComplete="off"
                      data-1p-ignore
                      data-lpignore="true"
                      autoFocus
                      value={d.nombre}
                      onChange={(e) => { setD({ ...d, nombre: e.target.value }); setErrores((x) => ({ ...x, nombre: undefined })); }}
                      placeholder="Ej: Laura Gómez"
                      aria-invalid={!!errores.nombre}
                      className={`${campo} ${errores.nombre ? "border-red-400" : "border-primary/15"}`}
                    />
                    {errores.nombre && <p className="mt-1 text-xs text-red-700">{errores.nombre}</p>}
                  </div>
                  <div>
                    <label htmlFor="nm-email" className="block text-sm font-semibold text-primary mb-1.5">Correo con el que va a entrar</label>
                    <input
                      id="nm-email"
                      name="nm-email"
                      type="email"
                      inputMode="email"
                      autoComplete="off"
                      data-1p-ignore
                      data-lpignore="true"
                      value={d.email}
                      onChange={(e) => { setD({ ...d, email: e.target.value }); setErrores((x) => ({ ...x, email: undefined })); }}
                      placeholder="nombre@vantrust.com.co"
                      aria-invalid={!!errores.email}
                      className={`${campo} ${errores.email ? "border-red-400" : "border-primary/15"}`}
                    />
                    {errores.email && <p className="mt-1 text-xs text-red-700">{errores.email}</p>}
                  </div>
                  <fieldset>
                    <legend className="text-sm font-semibold text-primary mb-1.5">Rol</legend>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {ROLES.map(({ valor, titulo, detalle, Icono }) => (
                        <label
                          key={valor}
                          className={`cursor-pointer rounded-2xl border-2 p-3.5 transition-colors ${
                            d.rol === valor ? "border-primary bg-primary/[0.03]" : "border-primary/10 hover:border-primary/25"
                          }`}
                        >
                          <input type="radio" name="nm-rol" value={valor} checked={d.rol === valor} onChange={() => setD({ ...d, rol: valor })} className="sr-only" />
                          <span className="flex items-center gap-2 font-bold text-primary">
                            <Icono className={`w-4 h-4 ${d.rol === valor ? "text-accent-dark" : "text-primary/40"}`} /> {titulo}
                          </span>
                          <span className="block mt-1 text-xs text-muted leading-snug">{detalle}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div>
                    <label htmlFor="nm-telegram" className="block text-sm font-semibold text-primary mb-1.5">
                      Chat de Telegram <span className="font-normal text-muted">(opcional)</span>
                    </label>
                    <input
                      id="nm-telegram"
                      name="nm-telegram"
                      autoComplete="off"
                      data-1p-ignore
                      value={d.telegram}
                      onChange={(e) => setD({ ...d, telegram: e.target.value })}
                      placeholder="Para avisarle de cada lead nuevo"
                      className={`${campo} border-primary/15`}
                    />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button type="button" onClick={cerrar} className="px-4 py-3 rounded-xl text-sm font-semibold text-primary/60 hover:text-primary">
                      Cancelar
                    </button>
                    <button type="submit" className="flex-1 bg-primary hover:bg-primary-light text-white font-bold py-3 rounded-xl transition-colors">
                      Revisar
                    </button>
                  </div>
                </form>
              )}

              {paso === "revisar" && (
                <div className="px-6 pt-5 pb-6">
                  <p className="text-sm text-muted">Vas a agregar a:</p>
                  <div className="mt-2 rounded-2xl border border-primary/10 bg-background/60 p-4">
                    <p className="text-lg font-bold text-primary">{d.nombre}</p>
                    <p className="text-sm text-primary/70">{d.email}</p>
                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                      <rolElegido.Icono className="w-4 h-4 text-accent-dark" /> {rolElegido.titulo}
                    </p>
                    <p className="text-xs text-muted">{rolElegido.detalle}</p>
                    {d.telegram.trim() && <p className="mt-2 text-xs text-muted">Telegram: {d.telegram.trim()}</p>}
                  </div>
                  <p className="mt-3 text-xs text-muted">
                    Se le crea una contraseña temporal que verás una sola vez.
                    {d.rol === "asesor" && " Empieza a recibir leads por turno apenas lo crees."}
                  </p>
                  <div className="mt-5 flex gap-2">
                    <button type="button" onClick={() => setPaso("datos")} disabled={enviando} className="px-4 py-3 rounded-xl text-sm font-semibold text-primary/60 hover:text-primary disabled:opacity-50">
                      Volver
                    </button>
                    <button
                      type="button"
                      onClick={crear}
                      disabled={enviando}
                      autoFocus
                      className="flex-1 bg-accent hover:bg-accent-light text-primary font-bold py-3 rounded-xl transition-colors disabled:opacity-60"
                    >
                      {enviando ? "Creando…" : `Sí, crear a ${primerNombre}`}
                    </button>
                  </div>
                </div>
              )}

              {paso === "listo" && (
                <div className="px-6 pt-4 pb-6">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-8 h-8 text-green-600 shrink-0" />
                    <div>
                      <p className="font-bold text-primary">{d.nombre} quedó en el equipo.</p>
                      <p className="text-sm text-muted">{clave ? "Pásale estos datos para entrar:" : aviso}</p>
                    </div>
                  </div>
                  {clave && (
                    <>
                      <div className="mt-4 rounded-2xl bg-primary text-white p-4">
                        <p className="text-xs text-white/60">Contraseña temporal · se muestra solo esta vez</p>
                        <div className="mt-1 flex items-center justify-between gap-3">
                          <code className="font-mono text-xl tracking-wider text-accent select-all">{clave}</code>
                          <button type="button" onClick={() => copiar("clave")} className="shrink-0 inline-flex items-center gap-1.5 text-sm font-semibold bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-lg">
                            <Copy className="w-4 h-4" /> {copiado === "clave" ? "Copiada" : "Copiar"}
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copiar("mensaje")}
                        className="mt-3 w-full inline-flex items-center justify-center gap-2 border-2 border-primary/10 hover:border-accent text-primary font-semibold py-2.5 rounded-xl transition-colors"
                      >
                        <Copy className="w-4 h-4" /> {copiado === "mensaje" ? "Mensaje copiado" : "Copiar mensaje para enviarle"}
                      </button>
                    </>
                  )}
                  <div className="mt-5 flex gap-2">
                    <button type="button" onClick={reiniciar} className="px-4 py-3 rounded-xl text-sm font-semibold text-primary/60 hover:text-primary">
                      Agregar otro
                    </button>
                    <button type="button" onClick={cerrar} className="flex-1 bg-primary hover:bg-primary-light text-white font-bold py-3 rounded-xl">
                      Listo
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
