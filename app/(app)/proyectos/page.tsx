import type { Metadata } from "next";
import Link from "next/link";
import { BotonNuevoProyecto } from "@/components/proyectos";
import { MigasTodo } from "@/components/volver";
import { formatoFecha, type Proyecto } from "@/lib/bajas";
import { listaProyectos } from "@/lib/datos";
import { plural } from "@/lib/ubicaciones";

export const metadata: Metadata = { title: "Proyectos" };

/** Proyectos: cada uno junta los materiales que va a usar; al finalizarlo se descuentan del inventario. */
export default async function ProyectosPage() {
  const { abiertos, finalizados } = await listaProyectos();

  return (
    <>
      <MigasTodo />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 className="h-page m-0">Proyectos</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/bajas" className="btn">
            Historial de bajas
          </Link>
          <BotonNuevoProyecto />
        </div>
      </div>
      <p className="mt-2 mb-4 max-w-prose text-mute">
        Anotá en cada proyecto los materiales que vas a usar. Mientras está abierto no se descuenta nada; al{" "}
        <b className="text-ink">finalizarlo</b> se descuentan todos juntos del inventario y quedan en el historial de
        bajas.
      </p>

      <h3 className="mt-7 mb-2.5 flex items-baseline gap-2 text-[17px] font-bold">
        Abiertos <span className="font-medium text-mute">{abiertos.length}</span>
      </h3>
      {abiertos.length ? (
        <ListaProyectos proyectos={abiertos} />
      ) : (
        <p className="empty">No hay proyectos abiertos. Creá uno con «+ Proyecto».</p>
      )}

      {finalizados.length ? (
        <>
          <h3 className="mt-7 mb-2.5 flex items-baseline gap-2 text-[17px] font-bold">
            Finalizados <span className="font-medium text-mute">{finalizados.length}</span>
          </h3>
          <ListaProyectos proyectos={finalizados} />
        </>
      ) : null}
    </>
  );
}

function ListaProyectos({ proyectos }: { proyectos: (Proyecto & { materiales: number })[] }) {
  return (
    <ul className="m-0 list-none border-t border-line p-0">
      {proyectos.map((p) => (
        <li key={p.id} className="border-b border-line">
          <Link
            href={`/proyectos/${p.id}`}
            className="grid min-h-11 gap-0.5 py-2.5 text-ink no-underline hover:bg-surf"
          >
            <span className="text-base font-bold">{p.nombre}</span>
            <span className="text-sm text-mute">
              {plural(p.materiales, "material", "materiales")} ·{" "}
              {p.finalizado_en
                ? `finalizado el ${formatoFecha(p.finalizado_en, false)}`
                : `creado el ${formatoFecha(p.creado_en, false)}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
