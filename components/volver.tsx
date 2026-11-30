import Link from "next/link";

/** Migas mínimas ("Todo") para las páginas de listas. */
export function MigasTodo() {
  return (
    <nav aria-label="Ruta" className="mb-2.5 flex text-sm">
      <Link href="/" className="inline-flex min-h-11 items-center px-0.5 text-mute underline">
        Todo
      </Link>
    </nav>
  );
}
