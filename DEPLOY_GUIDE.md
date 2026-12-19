# Guía de Despliegue en Producción (Supabase + Vercel)

## 1. Crear y configurar Supabase

1. Creá un proyecto en [Supabase](https://supabase.com/dashboard).
2. Ejecutá las migraciones de `supabase/migrations/` en orden (`001` a `019`) usando el SQL Editor o `supabase db push`.
3. Verificá que exista el bucket privado **`project-files`** (25 MB máx., no público).
4. En **Authentication -> Providers**, mantené habilitado Email/Password (y deshabilitá registros públicos si no correspondiera).
5. Creá el usuario administrador desde **Authentication -> Users** y marcá su registro en `public.admin_profiles` con `is_project_admin = true` (o el rol correspondiente según `005`/`015`). Activá MFA (TOTP) para ese usuario.

## 2. Configurar Cloudflare Turnstile

1. Creá un widget en Cloudflare Turnstile con los dominios exactos de producción (sin `https://`, sin rutas).
2. Guardá:
   - `VITE_TURNSTILE_SITE_KEY` (clave pública, usada por el navegador).
   - `TURNSTILE_SECRET_KEY` (clave secreta, **obligatoria en Vercel Production**).
   - `TURNSTILE_HOSTNAMES` (lista separada por comas, ej. `tudominio.com,www.tudominio.com`).

## 3. Configurar Upstash Redis (recomendado)

1. Creá una base de datos Redis REST gratuita en Upstash para rate limiting distribuido en `/api/*`.
2. Cargá `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` en Vercel.
   *(Si se omiten, `/api/*` usa un fallback en memoria por instancia.)*

## 4. Desplegar en Vercel

1. Importá el repositorio en Vercel (preset **Vite**, build command `npm run build`, output directory `dist`).
2. Cargá todas las variables de `.env.example` en **Project Settings -> Environment Variables**:
   - **Frontend (`VITE_*`):** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL`, `VITE_TURNSTILE_SITE_KEY`, y opcionalmente `VITE_COMPANY_NAME`, `VITE_CONTACT_EMAIL`, `VITE_WHATSAPP_NUMBER`, `VITE_WHATSAPP_DISPLAY`.
   - **Servidor (sin `VITE_`):** `SITE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `TURNSTILE_SECRET_KEY`, `TURNSTILE_HOSTNAMES`, `ALLOWED_ORIGINS`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.
3. `vite.config.js` inyecta automáticamente `VITE_SITE_URL` / `SITE_URL` / `VERCEL_PROJECT_PRODUCTION_URL` en `index.html` (canonical, OpenGraph, JSON-LD), `dist/robots.txt` y `dist/sitemap.xml` durante el build.

## 5. Verificación previa al release

```bash
npm run lint
npm run build
npm run verify:release
bun audit
```

Confirmá además:
- `/robots.txt` y `/sitemap.xml` apuntan al dominio oficial configurado.
- `/login` valida Turnstile y exige MFA (AAL2) si está enrolado.
- En `/dashboard -> Artículos en Blog` podés crear un borrador, editarlo, publicarlo y eliminarlo.
- Los formularios de `/contacto` y newsletter responden `200 OK` vía `/api/public-submit`.
