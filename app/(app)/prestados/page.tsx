import type { Metadata } from "next";
import { ListaItems } from "@/components/item-fila";
import { MigasTodo } from "@/components/volver";
import { itemsPrestados } from "@/lib/datos";
import type { ItemVista } from "@/lib/items";

export const metadata: Metadata = { title: "Prestados" };

/** Ítems prestados, agrupados por persona. */
export default async function PrestadosPage() {
  const items = await itemsPrestados();

  const porPersona = new Map<string, ItemVista[]>();
  for (const it of items) {
    const quien = it.prestado_a ?? "";
    porPersona.set(quien, [...(porPersona.get(quien) ?? []), it]);
  }

  return (
    <>
      <MigasTodo />
      <h2 className="h-page m-0">
        Prestados <span className="font-medium text-mute">{items.length}</span>
      </h2>
      {items.length ? (
        [...porPersona].map(([quien, lista]) => (
          <section key={quien}>
            <h3 className="mt-7 mb-2.5 flex items-baseline gap-2 text-[17px] font-bold">
              {quien} <span className="font-medium text-mute">{lista.length}</span>
            </h3>
            <ListaItems items={lista} mostrarRuta conDevuelto />
          </section>
        ))
      ) : (
        <p className="empty mt-4">No tenés nada prestado.</p>
      )}
    </>
  );
}
