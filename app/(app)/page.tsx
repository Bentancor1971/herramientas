import { ListaItems } from "@/components/item-fila";
import { BotonNuevoItem } from "@/components/item-form";
import { GrillaUbicaciones } from "@/components/tarjeta-ubicacion";
import { BotonNuevaUbicacion } from "@/components/ubicacion-acciones";
import { itemsDe, todasLasUbicaciones } from "@/lib/datos";
import { hijas } from "@/lib/ubicaciones";

/** Inicio: los espacios principales como tarjetas y los ítems que no tienen ubicación. */
export default async function Inicio() {
  const [todas, sueltos] = await Promise.all([todasLasUbicaciones(), itemsDe(null)]);
  const raices = hijas(todas, null);

  if (!todas.length && !sueltos.length) {
    return (
      <>
        <h2 className="h-page m-0">Tu espacio está vacío</h2>
        <div className="empty mt-4 grid justify-items-start gap-3">
          <p className="m-0">
            Empezá por el lugar grande (por ejemplo “Taller” o “Galpón”), después lo que hay adentro: estanterías,
            estantes, cajas.
          </p>
          <BotonNuevaUbicacion padreId={null} className="btn btn-pri">
            Crear la primera ubicación
          </BotonNuevaUbicacion>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 className="h-page m-0">Todo el espacio</h2>
        <div className="flex flex-wrap items-center gap-2">
          {todas.length ? (
            <a className="btn" href="/api/hoja/todas" target="_blank" rel="noreferrer">
              Etiquetas QR de todo
            </a>
          ) : null}
          <BotonNuevaUbicacion padreId={null}>+ Ubicación</BotonNuevaUbicacion>
          <BotonNuevoItem ubicacionId={null}>+ Ítem</BotonNuevoItem>
        </div>
      </div>

      {raices.length ? (
        <GrillaUbicaciones ubicaciones={raices} titulo="Lugares" />
      ) : (
        <>
          <h3 className="mt-7 mb-2.5 text-[17px] font-bold">Lugares</h3>
          <p className="empty">Sin ubicaciones todavía.</p>
        </>
      )}

      {sueltos.length ? (
        <ListaItems
          items={sueltos}
          titulo={
            <>
              Sin ubicación <span className="font-medium text-mute">{sueltos.length}</span>
            </>
          }
        />
      ) : null}
    </>
  );
}
