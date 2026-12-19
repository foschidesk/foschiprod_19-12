-- ============================================================================
-- Migration 020: Lead-to-Project 1-Click Conversion
-- FoschiDesk_ - Vincula proyectos creados desde leads (source_lead_id) y agrega
-- el RPC atómico SECURITY DEFINER public.convert_lead_to_project(...)
-- ============================================================================

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS source_lead_id UUID NULL
  REFERENCES public.contact_messages(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_source_lead_id_unique
  ON public.projects (source_lead_id)
  WHERE source_lead_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.convert_lead_to_project(
  p_lead_id UUID,
  p_title TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_priority TEXT DEFAULT 'media'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_lead public.contact_messages%ROWTYPE;
  v_existing public.projects%ROWTYPE;
  v_created public.projects%ROWTYPE;
  v_title TEXT;
  v_category TEXT;
  v_priority TEXT;
  v_slug_base TEXT;
  v_slug TEXT;
  v_token TEXT;
  v_notes TEXT;
  v_actor_email TEXT;
BEGIN
  IF NOT public.verify_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: solo administradores' USING ERRCODE = '42501';
  END IF;

  IF p_lead_id IS NULL THEN
    RETURN jsonb_build_object('error', 'ID de lead inválido.');
  END IF;

  -- Lock the lead row to make conversion idempotent under concurrent clicks
  SELECT * INTO v_lead
  FROM public.contact_messages
  WHERE id = p_lead_id
  FOR UPDATE;

  IF v_lead.id IS NULL THEN
    RETURN jsonb_build_object('error', 'No se encontró el lead especificado.');
  END IF;

  -- Return existing linked project if this lead was already converted
  SELECT * INTO v_existing
  FROM public.projects
  WHERE source_lead_id = p_lead_id
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    UPDATE public.contact_messages
    SET status = 'converted',
        responded = true,
        updated_at = NOW()
    WHERE id = p_lead_id
      AND (status IS DISTINCT FROM 'converted' OR COALESCE(responded, false) = false);

    RETURN jsonb_build_object(
      'project', to_jsonb(v_existing),
      'already_existed', true
    );
  END IF;

  v_category := NULLIF(LEFT(TRIM(COALESCE(p_category, '')), 80), '');
  IF v_category IS NULL THEN
    v_category := CASE LOWER(TRIM(COALESCE(v_lead.service, '')))
      WHEN 'ia' THEN 'Inteligencia Artificial'
      WHEN 'automatizacion' THEN 'Inteligencia Artificial'
      WHEN 'ventas' THEN 'Desarrollo Web'
      WHEN 'web' THEN 'Desarrollo Web'
      WHEN 'logistica' THEN 'Mobile App'
      WHEN 'consultoria' THEN 'Consultoría'
      ELSE 'Desarrollo Web'
    END;
  END IF;

  v_title := NULLIF(LEFT(TRIM(COALESCE(p_title, '')), 140), '');
  IF v_title IS NULL THEN
    v_title := LEFT(v_category || ' — ' || COALESCE(NULLIF(TRIM(v_lead.name), ''), 'Cliente'), 140);
  END IF;

  v_priority := LOWER(TRIM(COALESCE(p_priority, 'media')));
  IF v_priority NOT IN ('baja', 'media', 'alta', 'critica') THEN
    v_priority := 'media';
  END IF;

  v_slug_base := regexp_replace(LOWER(v_title), '[^a-z0-9]+', '-', 'g');
  v_slug_base := regexp_replace(v_slug_base, '^-+|-+$', '', 'g');
  IF v_slug_base = '' THEN
    v_slug_base := 'proyecto';
  END IF;
  v_slug := LEFT(v_slug_base, 80) || '-' || LEFT(replace(gen_random_uuid()::text, '-', ''), 8);

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  v_notes := CONCAT_WS(
    E'\n',
    'Origen: Lead #' || LEFT(v_lead.id::text, 8),
    CASE WHEN NULLIF(TRIM(COALESCE(v_lead.phone, '')), '') IS NOT NULL
      THEN 'Teléfono / WhatsApp: ' || TRIM(v_lead.phone)
      ELSE NULL
    END,
    CASE WHEN NULLIF(TRIM(COALESCE(v_lead.notes, '')), '') IS NOT NULL
      THEN 'Notas CRM: ' || TRIM(v_lead.notes)
      ELSE NULL
    END
  );

  INSERT INTO public.projects (
    title,
    slug,
    client_token,
    client_token_expires_at,
    client_name,
    client_email,
    category,
    status,
    priority,
    budget,
    spent,
    progress,
    description,
    deliverables,
    technologies,
    notes,
    source_lead_id,
    created_at,
    updated_at
  ) VALUES (
    v_title,
    v_slug,
    v_token,
    NOW() + INTERVAL '90 days',
    LEFT(COALESCE(NULLIF(TRIM(v_lead.name), ''), 'Cliente'), 140),
    NULLIF(LEFT(TRIM(COALESCE(v_lead.email, '')), 180), ''),
    v_category,
    'planificacion',
    v_priority,
    0,
    0,
    0,
    NULLIF(LEFT(TRIM(COALESCE(v_lead.message, '')), 4000), ''),
    ARRAY[]::text[],
    ARRAY[]::text[],
    NULLIF(LEFT(v_notes, 4000), ''),
    p_lead_id,
    NOW(),
    NOW()
  )
  RETURNING * INTO v_created;

  UPDATE public.contact_messages
  SET status = 'converted',
      responded = true,
      updated_at = NOW()
  WHERE id = p_lead_id;

  BEGIN
    v_actor_email := COALESCE(auth.jwt() ->> 'email', 'admin');
    INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
    VALUES (
      v_actor_email,
      'LEAD_CONVERTED_TO_PROJECT',
      'success',
      jsonb_build_object(
        'lead_id', p_lead_id,
        'project_id', v_created.id,
        'category', v_category
      )
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN jsonb_build_object(
    'project', to_jsonb(v_created),
    'already_existed', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.convert_lead_to_project(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.convert_lead_to_project(UUID, TEXT, TEXT, TEXT) TO authenticated;
