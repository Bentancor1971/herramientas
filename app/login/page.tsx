import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <main className="min-h-dvh grid grid-rows-[auto_1fr]">
      <header className="franja bg-y text-graphite">
        <div className="wrap py-[clamp(22px,3.5vw,40px)]">
          <h1 className="h-cond m-0 text-[clamp(34px,5vw,50px)]">
            Taller
            <small className="mt-1 block text-[15px] font-medium leading-snug [font-stretch:100%]">
              Dónde está cada herramienta y cuánto material queda
            </small>
          </h1>
        </div>
      </header>

      <section className="wrap w-full py-8">
        <div className="mx-auto max-w-sm">
          <h2 className="h-page mb-1">
            <span className="tape">Entrar</span>
          </h2>
          <p className="mb-6 text-mute">
            {next ? "Iniciá sesión para ver esa ubicación." : "Iniciá sesión para ver tu inventario."}
          </p>
          <LoginForm next={next} />
        </div>
      </section>
    </main>
  );
}
