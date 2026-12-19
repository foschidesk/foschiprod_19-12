# Diagnóstico de Base de Datos (Supabase PostgreSQL)

## Comprobación rápida desde SQL Editor

```sql
-- 1. Tablas esperadas
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- 2. RPCs administrativas y de analítica
SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'verify_admin',
    'get_leads_paginated',
    'get_analytics_summary',
    'get_admin_dashboard_overview'
  )
ORDER BY routine_name;

-- 3. Políticas RLS activas en blog_articles
SELECT policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'blog_articles'
ORDER BY policyname;
```

## Verificaciones esperadas

- `blog_articles` debe permitir:
  - `SELECT` público únicamente cuando `is_published = true`.
  - `SELECT`, `INSERT`, `UPDATE`, `DELETE` completo para admins autenticados (migración `011_fix_rls_role_targeting.sql`).
- El bucket `project-files` en Supabase Storage debe estar configurado como **privado** (`public = false`) con límite de 25 MB y lista de MIME types permitidos (`012` / `015` / `017`).
- `public.admin_profiles` debe tener `is_project_admin = true` únicamente para los usuarios administradores autorizados.

## Script local de diagnóstico

```bash
node scripts/test-api-url.js
```

Verifica la resolución de URLs REST y conectividad básica contra el entorno Supabase configurado.
