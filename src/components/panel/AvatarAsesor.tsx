import Image from "next/image";
import { EQUIPO } from "@/data/equipo";
import { colorAsesor, inicialesAsesor } from "@/lib/panel/colores-asesor";

// Foto de cada asesor en el panel: la misma de la sección Equipo del sitio.
// Se busca por correo y, si no, por nombre. Sin foto: iniciales con su color.

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

const POR_CORREO = new Map(EQUIPO.map((a) => [a.email.toLowerCase(), a.foto]));
const POR_NOMBRE = new Map(EQUIPO.map((a) => [normalizar(a.nombre), a.foto]));

export function fotoAsesor({ email, nombre }: { email?: string | null; nombre?: string | null }) {
  return (email && POR_CORREO.get(email.toLowerCase())) || (nombre && POR_NOMBRE.get(normalizar(nombre))) || null;
}

export default function AvatarAsesor({
  nombre,
  email,
  id,
  className = "w-10 h-10 text-sm",
  colorSinFoto,
}: {
  nombre: string | null;
  email?: string | null;
  /** Para el color de las iniciales cuando no hay foto. */
  id?: string | null;
  /** Tamaño y tamaño de letra. */
  className?: string;
  /** Color de las iniciales si no se quiere el del asesor (p. ej. administradores). */
  colorSinFoto?: string;
}) {
  const foto = fotoAsesor({ email, nombre });
  if (foto)
    return (
      <span aria-hidden="true" className={`relative shrink-0 overflow-hidden rounded-full bg-primary ring-2 ring-white ${className}`}>
        <Image src={foto} alt="" fill sizes="64px" className="object-cover object-top" />
      </span>
    );
  return (
    <span
      aria-hidden="true"
      className={`shrink-0 rounded-full flex items-center justify-center font-bold ${colorSinFoto ?? colorAsesor(id ?? nombre)} ${className}`}
    >
      {inicialesAsesor(nombre)}
    </span>
  );
}
