import Link from "next/link";

export const metadata = { title: "No encontrado" };

export default function NoEncontrado() {
  return (
    <main className="min-h-dvh grid grid-rows-[auto_1fr]">
      <header className="franja bg-y text-graphite">
        <div className="wrap py-[clamp(22px,3.5vw,40px)]">
          <Link href="/" className="text-inherit no-underline">
            <h1 className="h-cond m-0 text-[clamp(34px,5vw,50px)]">Taller</h1>
          </Link>
        </div>
      </header>

      <section className="wrap w-full py-8">
        <h2 className="h-page mb-2">
          <span className="tape">Acá no hay nada</span>
        </h2>
        <p className="mb-6 max-w-prose text-mute">
          Esta dirección no existe o la ubicación se borró. Si escaneaste una etiqueta vieja, puede que haya que
          reimprimirla.
        </p>
        <Link href="/" className="btn btn-pri">
          Ir a todo el espacio
        </Link>
      </section>
    </main>
  );
}
