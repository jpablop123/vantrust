import { Building2, Layers, Percent } from "lucide-react";
import { exigirMiembro } from "@/lib/panel/sesion";
import { tasas } from "@/lib/panel/comisiones";
import { INSURERS } from "@/lib/site";
import BarraPanel from "@/components/panel/BarraPanel";
import { EncabezadoPanel, TarjetaCifra } from "@/components/panel/Encabezado";
import ComisionesCliente from "@/components/panel/ComisionesCliente";

export const dynamic = "force-dynamic";

export default async function ComisionesPage() {
  const yo = await exigirMiembro("admin");
  const lista = await tasas();
  const configuradas = new Set(lista.filter((t) => !t.ramo).map((t) => t.aseguradora)).size;
  const excepciones = lista.filter((t) => t.ramo).length;
  const faltan = INSURERS.length - configuradas;

  return (
    <>
      <BarraPanel miembro={yo} actual="comisiones" />
      <EncabezadoPanel
        titulo="Comisiones"
        descripcion="El % que le paga cada aseguradora a Vantrust, según tus contratos. Con esto Métricas muestra lo que gana la agencia y no solo la prima."
      >
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <TarjetaCifra
            icono={Percent}
            etiqueta="Con % configurado"
            valor={`${configuradas} de ${INSURERS.length}`}
            nota="aseguradoras"
            tono={configuradas ? "destacada" : "normal"}
          />
          <TarjetaCifra
            icono={Building2}
            etiqueta="Sin %"
            valor={faltan}
            nota={faltan ? "sus ventas salen sin comisión" : "todas configuradas"}
            tono={faltan ? "alerta" : "normal"}
          />
          <TarjetaCifra icono={Layers} etiqueta="Excepciones por ramo" valor={excepciones} nota="% distinto para un ramo" />
        </div>
      </EncabezadoPanel>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ComisionesCliente aseguradoras={[...INSURERS]} tasas={lista} />
      </main>
    </>
  );
}
