import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sin conexión" };
export const dynamic = "force-static";

/** La muestra el service worker cuando no hay conexión. Sin datos: no requiere sesión. */
export default function SinConexion() {
  return (
    <main className="min-h-dvh grid grid-rows-[auto_1fr]">
      <header className="franja bg-y text-graphite">
        <div className="wrap py-[clamp(22px,3.5vw,40px)]">
          <h1 className="h-cond m-0 text-[clamp(34px,5vw,50px)]">Taller</h1>
        </div>
      </header>
      <section className="wrap w-full py-8">
        <h2 className="h-page mb-2">
          <span className="tape">Sin conexión</span>
        </h2>
        <p className="mb-6 max-w-prose text-mute">
          El inventario vive en internet y ahora no hay señal. Probá de nuevo cuando vuelva (en el taller, a veces
          ayuda acercarse a la puerta).
        </p>
        {/* Enlace normal (no Link): tiene que recargar de verdad para volver a probar la red. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="btn btn-pri">
          Reintentar
        </a>
      </section>
    </main>
  );
}
