"use client";

import { useEffect } from "react";

/**
 * Registra el service worker (solo en producción: en desarrollo interferiría con la recarga en caliente).
 * Los navegadores solo lo permiten en páginas seguras: https o localhost.
 */
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator) || !window.isSecureContext) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
