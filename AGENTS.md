# AGENTS.md — Convenciones del Repositorio FoschiDesk_

## Stack actual

- **Frontend:** React 18 + Vite 6 + TypeScript 5 + Tailwind CSS v4 + `vite-plugin-pwa`
- **Backend / Serverless:** Vercel Serverless Functions en `api/*.ts`
- **Base de datos / Auth / Storage:** Supabase (PostgreSQL + RLS + MFA + bucket privado `project-files`)
- **IA:** Gemini y Groq consumidos **solo desde servidor** vía `api/ai-proxy.ts`

## Reglas clave

1. **Secretos y variables de entorno:**
   - Leer configuración pública desde `import.meta.env.VITE_*` (ej. `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL`, `VITE_TURNSTILE_SITE_KEY`).
   - Nunca exponer claves de servidor (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `TURNSTILE_SECRET_KEY`, `UPSTASH_REDIS_REST_TOKEN`) en código cliente ni con prefijo `VITE_`.
2. **Dominio, SEO y CORS unificados:**
   - No hardcodear dominios distintos en `index.html`, `robots.txt`, `sitemap.xml` o `useDocumentSeo.ts`.
   - `vite.config.js` resuelve el dominio en build desde `VITE_SITE_URL`, `SITE_URL`, `VERCEL_PROJECT_PRODUCTION_URL` o `VERCEL_URL`, y genera `dist/robots.txt`, `dist/sitemap.xml` y `dist/rss.xml` (fallback). En producción (Vercel), `/sitemap.xml` y `/rss.xml` se enrutan a `api/sitemap.ts` y `api/rss.ts`.
   - `api/_shared.ts` usa esas mismas variables para validar CORS y hostnames de Turnstile.
3. **Blog editorial:**
   - Helpers puros en `src/utils/blogEditorial.ts` con tests unitarios en `src/utils/blogEditorial.test.ts`.
   - `blogService` (`src/services/backend.ts`) mantiene `getArticles()` estrictamente filtrado a `is_published = true` para lectores públicos, y expone `getAllArticles()`, `updateArticle()`, `togglePublished()` y `deleteArticle()` para `src/components/admin/BlogManager.tsx`.
   - Renderizado Markdown en React sin `dangerouslySetInnerHTML`.
4. **Migraciones:**
   - Solo en `supabase/migrations/` con patrón `NNN_descripcion.sql`.
   - Ejecutar `npm run verify:release` después de `npm run build` para verificar migraciones y ausencia de secretos en `dist/assets/`.
5. **Modularización y buscador global del panel admin:**
   - `AdminDashboard.tsx`, `LeadsManager.tsx` y `ProjectsManager.tsx` viven desacoplados en `src/components/admin/dashboard/`, `src/components/admin/leads/` y `src/components/admin/projects/`.
   - El buscador rápido global `Cmd+K` / `Ctrl+K` (`AdminCommandPalette.tsx`) usa helpers puros en `src/utils/adminSearch.ts` (tests en `src/utils/adminSearch.test.ts`) y `adminSearchService.ts` con respaldo en RPC `search_admin_global` (`021_admin_global_search_rpc.sql`).
   - Helpers puros de proyectos (`src/components/admin/projects/projectConfig.ts`) cuentan con pruebas en `tests/projectConfig.test.ts`.
6. **Validación:**
   - Frontend + API typecheck: `npm run lint`
   - Tests unitarios: `npm test` (`bun test src/utils/*.test.ts tests/*.test.ts`)
   - Build: `npm run build`
   - Auditoría de dependencias (repo usa `bun.lock`): `bun audit`
