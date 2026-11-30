"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Ese email no parece válido"),
  password: z.string().min(1, "Falta la contraseña"),
  next: z.string().optional(),
});

export type LoginState = { error?: string; email?: string };

/** Solo rutas internas ("/algo"), nunca "//otro-sitio" ni URLs absolutas. */
function destinoSeguro(next?: string) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

export async function iniciarSesion(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = LoginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message, email: String(formData.get("email") ?? "") };
  }

  const { email, password, next } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const msg =
      error.code === "invalid_credentials"
        ? "Email o contraseña incorrectos"
        : "No pude iniciar sesión. ¿Está levantado Supabase?";
    return { error: msg, email };
  }

  redirect(destinoSeguro(next));
}

export async function cerrarSesion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
