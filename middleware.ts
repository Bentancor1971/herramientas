import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Todo menos archivos estáticos, íconos, manifest, service worker y fotos firmadas
  // (esas ya llevan su propio token de Storage).
  matcher: [
    "/((?!_next/static|_next/image|storage/v1/object/sign/|favicon.ico|icons/|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
