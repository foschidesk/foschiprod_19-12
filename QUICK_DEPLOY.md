# Despliegue Rápido (Checklist)

1. **Supabase:** aplicar `supabase/migrations/001_*.sql` … `019_*.sql` y confirmar bucket privado `project-files`.
2. **Admin:** crear usuario en Supabase Auth, habilitar `is_project_admin = true` en `public.admin_profiles` y enrolar MFA.
3. **Turnstile:** crear widget con tu dominio final y cargar `VITE_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` y `TURNSTILE_HOSTNAMES`.
4. **Vercel env vars:** configurar todas las variables de `.env.example`, incluyendo `VITE_SITE_URL` y `SITE_URL` con el dominio oficial (para SEO, canonical, sitemap, CORS y Turnstile).
5. **Chequeos locales:**
   ```bash
   npm run lint
   npm run build
   npm run verify:release
   ```
6. **Deploy:** conectar el repo a Vercel y hacer deploy a producción.
