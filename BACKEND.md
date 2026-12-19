# Arquitectura Backend — Supabase + Vercel Serverless

Este proyecto utiliza **Supabase** (PostgreSQL, Auth con MFA, Storage privado y RLS) junto con **Vercel Serverless Functions** en `/api/*`.

## Tablas principales (`supabase/migrations/001` – `021`)

- `blog_articles` — Artículos del blog (incluye borradores `is_published = false` visibles solo para admins).
- `generated_articles` — Historial de artículos generados con IA.
- `contact_messages` — Leads enviados desde el formulario de contacto.
- `newsletter_subscribers` — Suscriptores al newsletter.
- `ai_api_logs` — Registro de consumo de endpoints de IA.
- `site_analytics` — Eventos y vistas de página.
- `admin_profiles` — Perfiles y bandera `is_project_admin` (por defecto `false`, desacoplada en `015_supabase_compatibility.sql`).
- `projects`, archivos de proyecto y seguimiento de horas — Gestión de entregas y portal privado (`/portal/:token`).
- `site_appearance_settings` — Paleta y ajustes visuales del sitio (`019_site_appearance_settings.sql`).

## Migraciones SQL

Ubicadas en `supabase/migrations/` con formato `NNN_nombre.sql` (`001_initial_schema.sql` hasta `021_admin_global_search_rpc.sql`).

Aplicar en orden desde Supabase SQL Editor o con Supabase CLI:

```bash
supabase link --project-ref <tu-project-ref>
supabase db push
```

Aspectos clave de seguridad ya incluidos en migraciones:
- `011_fix_rls_role_targeting.sql`: RLS estricto para `blog_articles` (público solo lee publicados; admins tienen CRUD completo incluyendo borradores).
- `012_storage_hardening.sql` / `015_supabase_compatibility.sql`: bucket privado `project-files` (límite 25 MB).
- `014_performance_analytics_leads_rpc.sql`: RPCs `get_leads_paginated`, `get_analytics_summary` y `get_admin_dashboard_overview`.
- `017_security_audit_hardening.sql`: exige `aal2` en `verify_admin()` si el usuario tiene MFA verificado y restringe tipos MIME permitidos en `project-files`.
- `018_security_audit_deep_hardening.sql`: tokens CSPRNG y validaciones reforzadas.
- `020_lead_to_project_conversion.sql`: columna `projects.source_lead_id` (única cuando no es nula) y RPC atómico admin-only `convert_lead_to_project(...)`.
- `021_admin_global_search_rpc.sql`: RPC `STABLE SECURITY DEFINER` admin-only `search_admin_global(p_query, p_limit)` para el buscador rápido `Cmd+K` / `Ctrl+K` (escapa comodines `ILIKE`, exige `verify_admin()` y proyecta solo columnas mínimas sin tokens privados).

## Funciones Serverless (`/api/*`)

- `POST /api/ai-proxy` — Proxy server-side hacia Gemini y Groq (lee `GEMINI_API_KEY` / `GROQ_API_KEY` del entorno del servidor).
- `POST /api/public-submit` — Envío seguro de formularios de contacto y newsletter con Turnstile y rate limit distribuido.
- `POST /api/portal-files` — Generación de URLs firmadas temporales para el bucket privado `project-files`.
- `GET /api/sitemap` (rewrite `/sitemap.xml`) — Sitemap XML dinámico con rutas estáticas + artículos publicados (`is_published = true`).
- `GET /api/rss` (rewrite `/rss.xml`) — Feed RSS 2.0 dinámico con artículos publicados del blog y escape XML estricto.
- `api/_feeds.ts` — Builders puros (`escapeXml`, `buildSitemapXml`, `buildRssXml`) cubiertos por tests unitarios en `tests/feeds.test.ts`.
- `api/_shared.ts` — CORS dinámico (`SITE_URL`, `VITE_SITE_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`, `ALLOWED_ORIGINS`), validación de Turnstile (`TURNSTILE_SECRET_KEY`, `TURNSTILE_HOSTNAMES`), rate limiting (Upstash Redis o memoria) y `verifyAdminToken`.
- `api/_schemas.ts` — Validación de payloads con Zod.

## Servicios frontend (`src/services/`)

- `supabase.ts` / `supabaseClient.ts` — Cliente Supabase configurado desde `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- `backend.ts` — `blogService` (CRUD completo: `getArticles`, `getAllArticles`, `getArticleBySlug`, `createArticle`, `updateArticle`, `togglePublished`, `deleteArticle`), `aiGenerationService`, `contactService`, `newsletterService`, `analyticsService`, `adminOverviewService`.
- `projectService.ts`, `userService.ts`, `feedbackService.ts`, `activityService.ts`, `appearanceService.ts`, `adminSearchService.ts` (con fallback automático en cliente si aún no se aplicó `021`), `authService.ts`, `adminRole.ts`, `aiAdminGuard.ts`.
