import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

/** Rutas que se pueden ver sin sesión. */
const PUBLICAS = ["/login", "/offline"];

/**
 * Refresca la sesión en cada request y manda a /login si no hay usuario.
 * Guarda la página pedida en ?next= para volver ahí después de entrar
 * (por ejemplo, al escanear el QR de una caja).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // No poner código entre createServerClient y getUser: es lo que refresca el token.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  const esPublica = PUBLICAS.some((p) => pathname === p || pathname.startsWith(p + "/"));

  if (!user && !esPublica) {
    // Los route handlers de /api responden 401 en vez de redirigir.
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Tenés que iniciar sesión" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return redirectConCookies(url, response);
  }

  if (user && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirectConCookies(url, response);
  }

  return response;
}

/** Redirige conservando las cookies de sesión que haya escrito Supabase. */
function redirectConCookies(url: URL, from: NextResponse) {
  const res = NextResponse.redirect(url);
  from.cookies.getAll().forEach((c) => res.cookies.set(c));
  return res;
}
