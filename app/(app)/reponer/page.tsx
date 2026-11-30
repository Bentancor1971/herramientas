import type { Metadata } from "next";
import { ListaItems } from "@/components/item-fila";
import { MigasTodo } from "@/components/volver";
import { itemsParaReponer } from "@/lib/datos";

export const metadata: Metadata = { title: "Para reponer" };

/** Materiales con mínimo cargado que llegaron a ese número. */
export default async function ReponerPage() {
  const items = await itemsParaReponer();

  return (
    <>
      <MigasTodo />
      <h2 className="h-page m-0">
        Para reponer <span className="font-medium text-mute">{items.length}</span>
      </h2>
      <p className="mt-2 mb-4 text-mute">
        Materiales que llegaron al mínimo que les cargaste. Con + sumás lo que compraste y salen de la lista.
      </p>
      {items.length ? (
        <ListaItems items={items} mostrarRuta />
      ) : (
        <p className="empty">
          Nada para reponer. Los materiales con un mínimo cargado aparecen acá cuando llegan a ese número.
        </p>
      )}
    </>
  );
}
