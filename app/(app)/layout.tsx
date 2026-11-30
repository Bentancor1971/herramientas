import Link from "next/link";
import { Suspense } from "react";
import { Arbol } from "@/components/arbol";
import { Buscador } from "@/components/buscador";
import { BotonNuevoItem } from "@/components/item-form";
import { MenuMas } from "@/components/menu-mas";
import { ToastProvider } from "@/components/toast";
import { BotonNuevaUbicacion } from "@/components/ubicacion-acciones";
import { UbicacionesProvider } from "@/components/ubicaciones-context";
import { contadores, todasLasUbicaciones } from "@/lib/datos";
import { getUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [user, n, ubicaciones] = await Promise.all([getUser(), contadores(), todasLasUbicaciones()]);

  return (
    <UbicacionesProvider value={ubicaciones}>
      <ToastProvider>
        <header className="franja bg-y text-graphite">
          <div className="wrap grid gap-4 py-[clamp(22px,3.5vw,40px)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link href="/" className="text-inherit no-underline">
                <h1 className="h-cond m-0 text-[clamp(34px,5vw,50px)]">
                  Taller
                  <small className="mt-1 block text-[15px] font-medium leading-snug [font-stretch:100%]">
                    Dónde está cada herramienta y cuánto material queda
                  </small>
                </h1>
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                <BotonNuevoItem>+ Ítem</BotonNuevoItem>
                <BotonNuevaUbicacion>+ Ubicación</BotonNuevaUbicacion>
                <MenuMas email={user?.email} />
              </div>
            </div>

            <Suspense>
              <Buscador />
            </Suspense>

            <nav aria-label="Resumen" className="flex flex-wrap items-center gap-2">
              <Link href="/" className="stat">
                <b>{n.items}</b> ítems
              </Link>
              <Link href="/" className="stat">
                <b>{n.ubicaciones}</b> ubicaciones
              </Link>
              <Link href="/reponer" className={`stat ${n.reponer ? "stat-warn" : ""}`}>
                <b>{n.reponer}</b> para reponer
              </Link>
              <Link href="/prestados" className="stat">
                <b>{n.prestados}</b> prestados
              </Link>
              <Link href="/proyectos" className="stat">
                <b>{n.proyectos}</b> {n.proyectos === 1 ? "proyecto abierto" : "proyectos abiertos"}
              </Link>
            </nav>
          </div>
        </header>

        <div className="wrap grid items-start gap-[18px] pt-6 pb-16 md:grid-cols-[290px_minmax(0,1fr)] md:gap-8">
          <aside>
            <Arbol totalItems={n.items} />
          </aside>
          <main>{children}</main>
        </div>
      </ToastProvider>
    </UbicacionesProvider>
  );
}
