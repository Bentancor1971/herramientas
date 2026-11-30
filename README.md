# Taller · inventario de herramientas y materiales

App web personal para saber dónde está cada herramienta y cuánto material queda en el taller.
Hecha con Next.js 15 (App Router) + TypeScript + Tailwind CSS 4 y Supabase (Postgres, Auth y Storage).

El prototipo HTML original quedó en [`prototipo/index.html`](prototipo/index.html) como referencia de diseño.

---

## Levantar todo desde cero en una máquina nueva

### 1. Requisitos

| Qué | Para qué |
|---|---|
| [Node.js](https://nodejs.org) 20 o más nuevo | Next.js y la CLI de Supabase |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Supabase local corre en contenedores. **Tiene que estar abierto.** |
| git | clonar el proyecto |

La CLI de Supabase **no hace falta instalarla aparte**: viene como dependencia del proyecto
(`npx supabase ...` o los scripts `npm run sb:*`).

### 2. Instalar y levantar

```bash
git clone <repo> taller && cd taller
npm install

# Abrí Docker Desktop y esperá a que diga "Engine running". Después:
npm run sb:start        # la primera vez baja varias imágenes (unos minutos)
```

`sb:start` aplica las migraciones de `supabase/migrations/` y carga `supabase/seed.sql`.

### 3. Variables de entorno

```bash
cp .env.example .env.local
npm run sb:status       # muestra las URL y claves locales
```

Completá `.env.local`:

| Variable | De dónde sale (`sb:status`) |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `API_URL` → `http://127.0.0.1:55321` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `ANON_KEY` |
| `SUPABASE_SERVICE_ROLE_KEY` | `SERVICE_ROLE_KEY` (solo para scripts del servidor, nunca en el cliente) |
| `APP_URL` | `http://localhost:3000` (es la URL que van a tener los QR) |

### 4. Arrancar la app

```bash
npm run dev
```

Abrí <http://localhost:3000> y entrá con el usuario de prueba del seed:

- **Email:** `yo@taller.local`
- **Contraseña:** `taller123`

El registro público está cerrado (`enable_signup: false`), así que no hay pantalla de "crear cuenta".

### Usarla desde el celular (misma red WiFi)

`npm run dev` muestra una línea `Network: http://192.168.x.x:3000`. Abrí esa dirección en el celular.
Todo lo de Supabase pasa por el servidor de Next (las fotos también, ver abajo), así que no hace
falta cambiar `.env.local`. Si Windows pregunta por el firewall la primera vez, permití Node.js en redes privadas.

---

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` | Next en modo desarrollo (<http://localhost:3000>) |
| `npm run build` + `npm start` | versión de producción en local (para probar la PWA y el service worker) |
| `npm run sb:start` | levanta Supabase local (Docker) |
| `npm run sb:stop` | lo apaga (los datos quedan guardados) |
| `npm run sb:status` | URL, claves y puertos locales |
| `npm run sb:reset` | **borra la base local** y la rehace: migraciones + seed |
| `npm run sb:types` | regenera `lib/database.types.ts` desde la base local |
| `npm run typecheck` / `npm run lint` | chequeos |
| `node scripts/generar-iconos.mjs` | regenera los íconos de la app (PWA, favicon, Apple) |

## Servicios locales

| Servicio | URL |
|---|---|
| App | <http://localhost:3000> |
| API de Supabase | <http://127.0.0.1:55321> |
| Studio (ver tablas, Storage, usuarios) | <http://127.0.0.1:55323> |
| Mailpit (mails de Auth) | <http://127.0.0.1:55324> |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:55322/postgres` |

> **¿Por qué 553xx y no los 543xx de siempre?** En Windows, Hyper-V/WinNAT suele reservar el rango
> 54225–54324 y Supabase no puede abrir sus puertos ("Intento de acceso a un socket no permitido").
> Por eso `supabase/config.jsonc` usa 55320–55329. Para ver los rangos reservados en tu máquina:
> `netsh interface ipv4 show excludedportrange protocol=tcp`.

---

## Cómo está armado

```
app/
  login/              login con email + contraseña (Server Action)
  (app)/              todo lo que exige sesión: franja amarilla, árbol y contenido
    page.tsx          inicio (espacios principales + ítems sin ubicación)
    ubicacion/[id]/   vista de una ubicación
    buscar/ reponer/ prestados/ datos/
    bajas/            historial de bajas (anular / reactivar)
    proyectos/        proyectos y sus materiales (se descuentan al finalizar)
    acciones/         Server Actions (ubicaciones, ítems, fotos, datos)
    error.tsx loading.tsx
  api/
    fotos/            subir foto (sharp)
    etiqueta/[id]/    etiqueta PNG (next/og)
    hoja/[id]/        hoja de etiquetas A4 (HTML para imprimir)
    exportar/         JSON / CSV
  offline/            página "Sin conexión" (la usa el service worker)
  manifest.ts         manifest de la PWA
  icon.svg apple-icon.png fonts/
components/           árbol, filas de ítems, formularios, modal, avisos con Deshacer, buscador, QR…
lib/
  supabase/           clientes de servidor, navegador y middleware (@supabase/ssr, con cookies)
  database.types.ts   tipos generados (npm run sb:types)
  datos.ts            consultas del servidor · schemas.ts / copia.ts validación con Zod
  fotos*.ts qr.ts     fotos (signed URLs, subida) · QR y etiquetas
assets/fonts/         Archivo estática (TTF) para las etiquetas PNG
public/sw.js icons/   service worker e íconos de la PWA
scripts/              generar-iconos.mjs
middleware.ts         sin sesión → /login?next=<página pedida>
supabase/
  config.jsonc        configuración de la CLI (formato nuevo de la CLI 3; equivale a config.toml)
  migrations/         TODO cambio de base va acá, nunca a mano en Studio
  seed.sql            usuario de prueba + 11 ubicaciones + 20 ítems
prototipo/            el prototipo HTML original (referencia de diseño)
```

### Base de datos

- **`ubicaciones`**: árbol (cada una puede tener `padre_id`). Un trigger impide ciclos.
- **`items`**: herramientas y materiales. `para_reponer` es una columna calculada
  (`material` activo con `cantidad <= stock_minimo`). `dado_de_baja_en` con fecha = dado de baja
  (sigue guardado pero no aparece en ubicaciones, búsquedas, listas ni contadores).
- **`bajas`**: historial. `tipo` `parcial` (se descontó `cantidad`) o `total` (el ítem salió del inventario),
  `motivo` (consumido, roto, perdido, vencido, regalado, otro), nota y, si salió de un proyecto, `proyecto_id`.
  Guarda el nombre y la unidad del ítem, así el historial sobrevive aunque el ítem se elimine.
- **`proyectos`** (`abierto` / `finalizado`) y **`proyecto_materiales`** (cuánto de cada material usa).
- **`ubicaciones_con_ruta`** (vista, `security_invoker`): ruta completa
  ("Taller › Estantería metálica › Estante 1"), profundidad e ítems contando sububicaciones.
- **rpc**: `buscar(texto)` (sin tildes ni mayúsculas, tolera errores de tipeo),
  `mover_ubicacion(id, nuevo_padre)`, `borrar_ubicacion(id)` (pasa todo al padre) y
  `restaurar_ubicacion(snapshot)` (para "Deshacer"), `sumar_cantidad(id, delta)` (botones − / +, atómico)
  e `importar(datos)` (reemplaza todo en una transacción).
- **rpc de bajas y proyectos**: `dar_de_baja(item, motivo, cantidad?, nota?)` (sin cantidad = baja total),
  `anular_baja(id)` (devuelve la cantidad o reactiva el ítem), `fijar_material(proyecto, item, cantidad, sumar?)`
  (0 lo quita), `finalizar_proyecto(id)` (descuenta cada material sin bajar de 0 y devuelve lo que no alcanzó)
  y `reabrir_proyecto(id)` (devuelve lo descontado).
- **RLS** en todas las tablas: cada usuario ve y toca solo lo suyo (`owner_id = auth.uid()`).
- **Storage**: bucket privado `fotos`; cada usuario solo lee y escribe en `fotos/{su uid}/...`.

### Fotos

1. El navegador achica la foto a 2000 px (las del celular pesan 5–12 MB; Vercel corta a 4,5 MB).
2. `POST /api/fotos` (route handler) la deja con **sharp** en máx. 1200 px JPEG 80 + miniatura de 300 px,
   respetando la orientación EXIF, y guarda `fotos/{uid}/{item|ubicacion}/{id}.jpg` y `{id}_thumb.jpg`.
3. Se muestran con **signed URLs de 1 hora** generadas en el servidor. Las URLs son relativas
   (`/storage/v1/object/sign/...`) y `next.config.ts` las reenvía a Supabase: así funcionan igual desde el celular.
4. Al borrar algo con foto, el archivo se borra recién cuando vence el "Deshacer" (7 s).

### QR y etiquetas

- Cada ubicación tiene un QR que apunta a `${APP_URL}/ubicacion/[id]` (botón **QR** en la ubicación).
- `GET /api/etiqueta/[id]` → etiqueta PNG 1200×400 (QR + nombre como cinta de rotuladora + ruta),
  armada con `next/og` y las fuentes de `assets/fonts/` (Archivo estática, TTF).
- `GET /api/hoja/[id]` → hoja A4 lista para imprimir (3 × 8, QR en SVG) de esa ubicación y todo lo de adentro.
  `GET /api/hoja/todas` → todas. Imprimir al 100 %.
- **Para probar el escaneo en local**, poné `APP_URL=http://<IP de tu PC>:3000` en `.env.local` y reiniciá
  `npm run dev`: con `localhost` el celular no llega. En la nube, `APP_URL` es el dominio final (y hay que
  reimprimir las etiquetas).

### Copias (exportar / importar)

Menú **Más ▾ › Copia de seguridad y restaurar…** (`/datos`).

- **JSON**: `GET /api/exportar?formato=json` trae los datos; si se piden fotos, el navegador baja cada una
  y la mete en el archivo en base64 (así ninguna respuesta pasa el límite de 4,5 MB de Vercel).
- **CSV**: `GET /api/exportar?formato=csv`, con `;` y coma decimal (como lo espera Excel en castellano).
- **Importar** reemplaza todo en una transacción (rpc `importar`) y después el navegador sube las fotos
  de a una. Devuelve lo que había para el **Deshacer**; las fotos viejas se borran cuando vence.
  Acepta también las copias del prototipo HTML (`{ locs, items }`).

### Bajas y proyectos

- **Dar de baja** (ficha del ítem › *Dar de baja…*): *una cantidad* (se descuenta, el ítem sigue) o *todo*
  (sale del inventario y queda guardado). Siempre con motivo; la nota es opcional. Aviso con *Deshacer*.
- **Eliminar** sigue existiendo, pero es para cargas equivocadas: borra sin dejar historial.
- **Historial** (`/bajas`, menú *Más ▾*): filtra por motivo o *Fuera de inventario*. *Anular* devuelve la cantidad;
  *Reactivar* devuelve el ítem al inventario. Las dos sacan la baja del historial.
- **Proyectos** (`/proyectos`, contador en la franja): se le asignan materiales con cantidades (solo materiales,
  no herramientas; si agregás uno que ya estaba, se suma). Mientras está abierto no se descuenta nada.
  *Finalizar y descontar* descuenta todo junto (si no alcanza, descuenta lo que hay y avisa cuánto faltó) y deja
  una baja «consumido» por material ligada al proyecto. *Reabrir* devuelve lo descontado.
- El botón **−** de las listas sigue siendo rápido y sin motivo (no deja historial).
- El **CSV** es el inventario actual (sin lo dado de baja). La **copia JSON** (versión 2) incluye todo: ítems dados
  de baja, proyectos y el historial. Las copias de la versión 1 se siguen pudiendo restaurar.

### PWA y tema

- `app/manifest.ts` + íconos en `public/icons/` (generados con `scripts/generar-iconos.mjs`).
- `public/sw.js`: las páginas siempre vienen de la red (datos al día); sin conexión muestra `/offline`.
  Solo guarda archivos estáticos e íconos, nunca datos ni fotos. Se registra **solo en producción**
  y **solo en https o localhost**: para probarlo en local, `npm run build` y `npm start`.
- Tema: **Más ▾ › Tema** (Auto / Claro / Oscuro), guardado en el navegador. Auto sigue al sistema.

### Hacer un cambio en la base

1. Crear la migración: `npx supabase migration new nombre_del_cambio`.
2. Escribir el SQL en el archivo nuevo de `supabase/migrations/`.
3. `npm run sb:reset` (aplica todo desde cero + seed) y `npm run sb:types`.
   Si tenés datos locales que no querés perder, en vez de `sb:reset` usá `npx supabase migration up`
   (aplica solo las migraciones nuevas).

---

## Problemas comunes

- **`failed to connect to the docker API`** → Docker Desktop está cerrado. Abrilo y esperá a que arranque.
- **`ports are not available ... 553xx`** → Windows reservó también ese rango. Mirá
  `netsh interface ipv4 show excludedportrange protocol=tcp` y cambiá los puertos en
  `supabase/config.jsonc` (y `NEXT_PUBLIC_SUPABASE_URL` en `.env.local`).
- **"No pude iniciar sesión. ¿Está levantado Supabase?"** → `npm run sb:status`; si no responde, `npm run sb:start`.
- **Entrar falla después de un `sb:reset`** → las claves locales no cambian, pero la sesión vieja sí
  quedó inválida: salí y volvé a entrar.

## Pasar a la nube

Ver [PASAR_A_LA_NUBE.md](PASAR_A_LA_NUBE.md): Supabase en la nube, Vercel, pasar los datos y reimprimir las etiquetas.
