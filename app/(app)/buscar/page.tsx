import type { Metadata } from "next";
import { ListaItems } from "@/components/item-fila";
import { BotonNuevoItem } from "@/components/item-form";
import { GrillaUbicaciones } from "@/components/tarjeta-ubicacion";
import { MigasTodo } from "@/components/volver";
import { buscar, todasLasUbicaciones } from "@/lib/datos";

type Props = { searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams;
  return { title: q ? `Buscar “${q}”` : "Buscar" };
}

export default async function BuscarPage({ searchParams }: Props) {
  const q = ((await searchParams).q ?? "").trim();

  if (!q) {
    return (
      <>
        <MigasTodo />
        <h2 className="h-page m-0">Buscar</h2>
        <p className="mt-3 text-mute">Escribí arriba el nombre de una herramienta, un material o un lugar.</p>
      </>
    );
  }

  const [{ ubicacionIds, items }, todas] = await Promise.all([buscar(q), todasLasUbicaciones()]);
  const porId = new Map(todas.map((u) => [u.id, u]));
  const ubicaciones = ubicacionIds.map((id) => porId.get(id)).filter((u) => u !== undefined);

  return (
    <>
      <MigasTodo />
      <h2 className="h-page m-0">Resultados para “{q}”</h2>

      {ubicaciones.length ? (
        <GrillaUbicaciones
          ubicaciones={ubicaciones}
          titulo={
            <>
              Ubicaciones <span className="font-medium text-mute">{ubicaciones.length}</span>
            </>
          }
        />
      ) : null}

      {items.length ? (
        <ListaItems
          items={items}
          mostrarRuta
          mostrarNotas
          titulo={
            <>
              Ítems <span className="font-medium text-mute">{items.length}</span>
            </>
          }
        />
      ) : (
        <>
          <h3 className="mt-7 mb-2.5 flex items-baseline gap-2 text-[17px] font-bold">
            Ítems <span className="font-medium text-mute">0</span>
          </h3>
          <div className="empty flex flex-wrap items-center gap-x-2 gap-y-2">
            <span>No encontré {ubicaciones.length ? "ítems" : "nada"} con ese nombre.</span>
            <BotonNuevoItem ubicacionId={null} nombre={q} className="btn btn-pri">
              Agregar «{q}»
            </BotonNuevoItem>
          </div>
        </>
      )}
    </>
  );
}
