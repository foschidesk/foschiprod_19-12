# Resolución de Problemas Frecuentes

## 1. Error en `/api/public-submit` o `/api/ai-proxy` en producción
- **Turnstile no configurado:** En `VERCEL_ENV === 'production'`, `TURNSTILE_SECRET_KEY` es obligatorio. Verificá que `TURNSTILE_HOSTNAMES` incluya el dominio exacto (sin `https://`).
- **CORS rechazado:** Verificá `SITE_URL`, `VITE_SITE_URL`, `VERCEL_PROJECT_PRODUCTION_URL` y `ALLOWED_ORIGINS`.
- **Rate limit (429):** Configurá `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` para límites consistentes entre instancias serverless.

## 2. El panel `/dashboard` no muestra datos o bloquea el acceso
- Confirmá que el usuario tenga `is_project_admin = true` en `public.admin_profiles`.
- Si el usuario tiene un factor MFA verificado en Supabase Auth, debe iniciar sesión con nivel **`aal2`** (`verify_admin()` rechaza sesiones `aal1` por diseño).
- Revisá que se hayan ejecutado todas las migraciones `001`–`019` en Supabase.

## 3. Problemas al crear/editar artículos en el Blog
- **Slug duplicado:** La columna `blog_articles.slug` tiene restricción `UNIQUE`. Cambiá el slug y volvé a guardar.
- **No aparecen borradores:** `blogService.getArticles()` solo devuelve `is_published = true` para lectores públicos. El panel admin usa `blogService.getAllArticles()` y requiere política RLS `"Admin read all blog_articles"` (`011_fix_rls_role_targeting.sql`).

## 4. SEO, canonical o sitemap con dominio incorrecto
- Definí `VITE_SITE_URL` y `SITE_URL` en Vercel y volvé a compilar (`npm run build`).
- `vite.config.js` regenera `dist/robots.txt`, `dist/sitemap.xml` y reemplaza `__SITE_URL__` en `dist/index.html` automáticamente.

## 5. Auditoría de dependencias (`bun audit`)
- Este proyecto usa **`bun.lock`** (no `package-lock.json`), por lo que debés correr `bun audit` en lugar de `npm audit`.
- `ajv` quedó actualizado a `8.18.0` vía `overrides` y se eliminaron `uuid` / `@types/uuid` (no utilizados).
- Revisión actual (**4 avisos moderados**, solo en dependencias transitivas de build/dev tooling, **no** incluidas en el bundle del navegador):
  - `glob@11.1.0, 14.0.9` (2 avisos moderados) vía `@vercel/node > @vercel/nft` y `workbox-build`.
  - `minimatch@3.1.5, 5.1.9, 10.2.6, 11.0.19` (2 avisos moderados) vía `glob`.
- Evitá forzar `overrides` entre versiones mayores de `glob`/`minimatch` sin probar `npm run build` y las funciones Vercel.
