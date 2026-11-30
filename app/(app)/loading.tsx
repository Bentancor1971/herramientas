/** Mientras carga una página (señal lenta en el taller): un aviso simple en vez de quedarse "colgado". */
export default function Cargando() {
  return (
    <p role="status" className="m-0 animate-pulse text-mute">
      Cargando…
    </p>
  );
}
