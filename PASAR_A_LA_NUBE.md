# Pasar Taller a la nube (Supabase + Vercel)

Guía paso a paso para dejar de depender de la PC: la base y las fotos pasan a **Supabase** (supabase.com)
y la app a **Vercel**. Tiempo estimado: 45 minutos. Nada de esto está hecho todavía.

Al terminar vas a tener:

- la app en `https://<tu-dominio>` (o `https://<proyecto>.vercel.app`), instalable en el celular;
- tus datos reales y fotos en Supabase, con el registro público cerrado y un solo usuario (vos);
- etiquetas QR nuevas apuntando al dominio de verdad.

> Todos los comandos se corren desde la carpeta del proyecto. La CLI de Supabase ya viene en el proyecto:
> se usa con `npx supabase …` (no hace falta instalarla aparte).

---

## 0. Antes de empezar: copia de seguridad local

1. Levantá todo en local (`npm run sb:start` y `npm run dev`) y entrá a la app.
2. **Más ▾ › Copia de seguridad y restaurar… › Descargar copia (JSON)** con "Incluir las fotos" marcado.
3. Guardá ese archivo en un lugar seguro (es lo que vas a cargar en la nube en el paso 6).

Si todavía tenés los datos de ejemplo del seed y no los querés en la nube, no pasa nada: en la nube vas
a restaurar *tu* copia, que reemplaza todo.

---

## 1. Crear el proyecto en Supabase

1. Entrá a <https://supabase.com/dashboard> y creá un proyecto nuevo.
   - **Región:** la más cercana (por ejemplo *South America (São Paulo)*).
   - **Database password:** generá una y guardala en tu gestor de contraseñas (la pide `db push`).
2. Cuando termine de crearse, anotá el **Project ref**: es la parte `xxxxxxxx` de
   `https://xxxxxxxx.supabase.co` (también está en *Project Settings › General*).

## 2. Conectar el proyecto local con el de la nube

```bash
npx supabase login                          # abre el navegador para autorizar la CLI
npx supabase link --project-ref <ref>       # pide la database password del paso 1
```

## 3. Aplicar las migraciones

```bash
npx supabase db push
npx supabase migration list                 # local y remoto tienen que coincidir
```

Esto crea en la nube exactamente lo mismo que en local, porque todo está en `supabase/migrations/`:
tablas, índices, RLS, la vista `ubicaciones_con_ruta`, las funciones (`buscar`, `mover_ubicacion`,
`borrar_ubicacion`, `restaurar_ubicacion`, `sumar_cantidad`, `importar`) y el **bucket privado `fotos`
con sus políticas**.

> `db push` **no** carga `supabase/seed.sql`: el usuario de prueba y los datos de ejemplo se quedan en local.

## 4. Configurar Auth y crear tu usuario

En el panel de Supabase:

1. **Authentication › Sign In / Providers**
   - *Allow new users to sign up*: **apagado** (registro público cerrado, igual que en local).
   - *Email* habilitado (es el que usa la app).
2. **Authentication › URL Configuration**
   - *Site URL*: la URL final de la app (por ejemplo `https://taller.tudominio.com`).
     Si todavía no la sabés, completala después del paso 5.
3. **Authentication › Users › Add user › Create new user**
   - Tu email y una contraseña larga.
   - Marcá **Auto Confirm User** (no hay mails de confirmación en este flujo).

> Alternativa por CLI: `npx supabase config push` sube `supabase/config.jsonc`. Ojo: también subiría
> `site_url: http://localhost:3000`. Si la usás, cambiá antes `site_url` y `additional_redirect_urls`
> por la URL de producción. Lo más simple es hacerlo desde el panel como arriba.

## 5. Desplegar en Vercel

1. Subí el proyecto a un repositorio de GitHub (privado). **No subas `.env.local`** (ya está en `.gitignore`).
2. En <https://vercel.com/new> importá el repositorio. Framework: Next.js (lo detecta solo).
3. **Environment Variables** (en *Project Settings › API Keys* de Supabase están los valores):

   | Variable | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | la clave **anon** (pública) |
   | `APP_URL` | la URL final, **sin barra al final**: `https://taller.tudominio.com` |

   **No** cargues `SUPABASE_SERVICE_ROLE_KEY` en Vercel: la app no la usa (todo pasa por la sesión del
   usuario y RLS). Solo haría falta para el script opcional del paso 6, que corre en tu PC.
4. *Deploy*. Si vas a usar dominio propio, agregalo en *Settings › Domains* y después actualizá `APP_URL`
   y el *Site URL* de Supabase (paso 4) con ese dominio, y volvé a desplegar.
5. Entrá a la URL y logueate con el usuario del paso 4. Tiene que aparecer "Tu espacio está vacío".

## 6. Pasar tus datos

### Opción A (recomendada): con la copia de la app

1. En la app **en la nube**: **Más ▾ › Copia de seguridad y restaurar… › Elegir archivo…**
2. Elegí el JSON del paso 0. Revisá el resumen ("Tiene N ubicaciones y M ítems, con K fotos").
3. **Reemplazar todo**. La app crea todo a tu nombre (el `owner_id` se reasigna solo) y después sube las
   fotos de a una, mostrando el avance. Los ids se conservan.

Las fotos viajan de a una a propósito: en Vercel cada pedido tiene un límite de 4,5 MB.

### Opción B: script con la service role

Para muchísimos datos o si preferís no pasar por el navegador: un script en tu PC que lea con la
service role **local** y escriba con la service role **de la nube**:

1. Buscar el id de tu usuario en la nube (`auth.admin.listUsers()` filtrando por email).
2. Copiar `ubicaciones` (primero sin `padre_id`, después actualizándolo) e `items`, poniendo
   `owner_id = <id en la nube>`.
3. Por cada `foto_path` (`<uid-local>/item/<id>.jpg` y su `_thumb.jpg`): bajar del bucket local y subir
   al de la nube como `<uid-nube>/item/<id>.jpg`, y actualizar `foto_path`.

No está escrito todavía (la opción A hace lo mismo y ya está probada); si lo querés, se arma en un rato.
Nunca pongas la service role en el código de la app ni en variables `NEXT_PUBLIC_…`.

## 7. Reimprimir las etiquetas QR

Las etiquetas impresas en local apuntan a `http://localhost:3000/…` y **no sirven** desde el celular.
Con `APP_URL` ya apuntando al dominio final:

1. **Más ▾ › Etiquetas QR de todas las ubicaciones** → **Imprimir** (A4, al 100 %).
2. Escaneá una con el celular: tiene que abrir esa ubicación (la primera vez pide el login).

Si algún día cambiás de dominio, hay que cambiar `APP_URL` y reimprimir.

## 8. Instalar la app en el celular

Abrí la URL de producción (tiene que ser **https**: en la red local por http los navegadores no dejan
instalar ni usar el service worker).

- **Android (Chrome):** menú ⋮ › *Instalar app* (o *Agregar a la pantalla principal*).
- **iPhone (Safari):** botón Compartir › *Agregar a inicio*.

Queda con el ícono amarillo y abre a pantalla completa. Si no hay señal, muestra "Sin conexión" en vez de
un error del navegador.

---

## Verificación final

- [ ] `npx supabase migration list` muestra las mismas migraciones en local y remoto.
- [ ] En el panel: *Allow new users to sign up* apagado y tu usuario creado y confirmado.
- [ ] Login en producción con tu usuario; con una contraseña mala dice "Email o contraseña incorrectos".
- [ ] Están tus ubicaciones, ítems y fotos (abrí un ítem con foto).
- [ ] Probá −/+, mover un ítem, borrar y **Deshacer**, buscar sin tildes.
- [ ] El QR de una etiqueta nueva abre la ubicación en el celular.
- [ ] La app se instala en el celular.
- [ ] En Storage › `fotos` las carpetas empiezan con el id de **tu usuario de la nube**.

## Cosas a tener en cuenta

- **Copias:** descargá una copia JSON (con fotos) cada tanto, sobre todo antes de cambios grandes.
  El plan gratis de Supabase no tiene restauración a un momento anterior.
- **Plan gratis de Supabase:** si el proyecto pasa una semana sin uso, Supabase lo puede pausar; se
  reactiva desde el panel.
- **Claves:** la anon key es pública por diseño (RLS protege los datos). La service role key y la
  database password nunca van a git ni a Vercel. Si alguna se filtra, regenerala desde el panel.
- **Cambios de base de ahora en más:** siempre como migración nueva en `supabase/migrations/`, probada en
  local con `npm run sb:reset`, y después `npx supabase db push`.
- **Tipos:** `npm run sb:types` los genera desde la base local; como las migraciones son las mismas, sirven
  también para la nube.
