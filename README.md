# FoschiDesk_

Aplicación web y suite operativa para **FoschiDesk_** (consultoría tecnológica, diseño web UI/UX, aplicaciones fullstack, agentes de WhatsApp/IA y automatizaciones).

## Stack actual

- **Frontend:** React 18 + Vite 6 + TypeScript + Tailwind CSS v4 + `vite-plugin-pwa`
- **Backend / Serverless:** Vercel Serverless Functions (`/api/ai-proxy.ts`, `/api/portal-files.ts`, `/api/public-submit.ts`, `/api/sitemap.ts`, `/api/rss.ts`)
- **Base de datos, Auth y Storage:** Supabase (PostgreSQL + RLS + MFA + bucket privado `project-files`)
- **IA:** Google Gemini (`GEMINI_API_KEY`) y Groq (`GROQ_API_KEY`) ejecutados únicamente desde servidor
- **Protección anti-bot:** Cloudflare Turnstile (`VITE_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`)
- **Rate limiting distribuido:** Upstash Redis REST (opcional, con fallback en memoria)

## Scripts principales

```bash
npm run dev             # Servidor local Vite en puerto 3000
npm run build           # Build de producción + robots.txt, sitemap.xml y rss.xml fallback
npm run lint            # Typecheck de frontend y funciones serverless (/api/*)
npm run typecheck       # Alias de typecheck completo
npm test                # Tests unitarios (bun test)
npm run verify:release  # Valida migraciones y escanea dist/ buscando secretos filtrados
```

## Variables de entorno

Copiá `.env.example` a `.env.local` para desarrollo local y configurá las variables equivalentes en **Vercel -> Project Settings -> Environment Variables**.

- **Dominio y SEO unificados:** `VITE_SITE_URL` (frontend y build de `index.html`, `robots.txt` y `sitemap.xml`) y `SITE_URL` (servidor para CORS y validación Turnstile). Si no se definen, en Vercel se resuelve automáticamente con `VERCEL_PROJECT_PRODUCTION_URL` o `VERCEL_URL`.
- **Nunca** expongas claves privadas (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `TURNSTILE_SECRET_KEY`, `UPSTASH_REDIS_REST_TOKEN`) con prefijo `VITE_`.

## Rutas y módulos

- `/` — Landing principal con secciones de servicios, demo IA, planes, nosotros, FAQ y contacto.
- `/blog` — Blog público con lectura por `?post=<slug>`, búsqueda, categorías y marcadores locales.
- `/login` — Acceso administrativo protegido con Supabase Auth (+ MFA AAL2 cuando esté enrolado).
- `/dashboard` — Panel administrativo modularizado (`admin/dashboard`, `admin/leads`, `admin/projects`) con **buscador rápido global `Cmd+K` / `Ctrl+K`**: métricas, Leads (con conversión a proyecto en 1 clic), Suscriptores Newsletter, Proyectos, Archivos, **Gestión Editorial completa del Blog** (crear, editar, borradores, publicar, eliminar con vista previa Markdown), Generador IA, Apariencia, Usuarios, Seguridad y Estado DB.
- `/portal/:token` — Portal privado de cliente con acceso seguro a avances y archivos firmados.

## Documentación adicional

- `BACKEND.md` — Arquitectura de Supabase, migraciones (`001`–`021`), RLS y endpoints `/api/*`.
- `DEPLOY_GUIDE.md` — Guía completa de despliegue en producción con Supabase + Vercel + Turnstile + Upstash.
- `QUICK_DEPLOY.md` — Checklist rápido de puesta en marcha.
- `TROUBLESHOOTING.md` — Diagnóstico de errores frecuentes y notas de auditoría de dependencias.
- `DATABASE_DIAGNOSIS.md` — Cómo verificar tablas, RPCs y políticas RLS en Supabase.
- `AGENTS.md` — Convenciones del repositorio para desarrollo y mantenimiento.
