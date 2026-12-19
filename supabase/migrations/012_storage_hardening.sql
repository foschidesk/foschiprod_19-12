-- ============================================================================
-- Migration 012: Storage Bucket Hardening & Upload Constraints (Fase 2)
-- FoschiDesk_ - Politicas admin en storage.objects y limites en project_files
-- Nota: la visibilidad privada del bucket `project-files` (isPublic: false)
-- se aplica mediante PATCH /api/storage/buckets/project-files en InsForge Storage API.
-- ============================================================================

-- 1. Politicas en storage.objects para permitir gestion completa a cualquier administrador
--    autenticado (verify_admin()), manteniendo bloqueado el acceso directo anonimo.
DROP POLICY IF EXISTS "Admin full access project-files objects" ON storage.objects;
CREATE POLICY "Admin full access project-files objects"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'project-files' AND public.verify_admin())
  WITH CHECK (bucket_id = 'project-files' AND public.verify_admin());

-- 2. Restricciones de integridad en public.project_files (tamano max 25 MB, campos validos)
ALTER TABLE public.project_files
  DROP CONSTRAINT IF EXISTS chk_project_files_size_limit;
ALTER TABLE public.project_files
  ADD CONSTRAINT chk_project_files_size_limit
  CHECK (file_size >= 0 AND file_size <= 26214400);

ALTER TABLE public.project_files
  DROP CONSTRAINT IF EXISTS chk_project_files_nonempty_key;
ALTER TABLE public.project_files
  ADD CONSTRAINT chk_project_files_nonempty_key
  CHECK (LENGTH(TRIM(file_key)) > 0 AND LENGTH(TRIM(name)) > 0);
