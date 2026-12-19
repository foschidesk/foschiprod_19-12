-- ============================================
-- Migration 002: Admin Security & Password Resets
-- InsForge PostgreSQL Database Migration
-- ============================================

-- Enable pgcrypto extension for crypt and gen_salt
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Ensure contact_messages has phone and notes columns for leads management
ALTER TABLE IF EXISTS contact_messages ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE IF EXISTS contact_messages ADD COLUMN IF NOT EXISTS notes TEXT;

-- ============================================
-- PASSWORD RESETS TABLE
-- Stores temporary verification codes & tokens for administrator password recovery
-- ============================================
CREATE TABLE IF NOT EXISTS password_resets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  code VARCHAR(10) NOT NULL,
  token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN DEFAULT false,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_password_resets_email ON password_resets(email);
CREATE INDEX IF NOT EXISTS idx_password_resets_code ON password_resets(code);
CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(token);
CREATE INDEX IF NOT EXISTS idx_password_resets_expires ON password_resets(expires_at);

-- Enable Row Level Security (RLS)
ALTER TABLE password_resets ENABLE ROW LEVEL SECURITY;

-- Allow public to request password reset
DROP POLICY IF EXISTS "Public can request password resets" ON password_resets;
CREATE POLICY "Public can request password resets"
  ON password_resets FOR INSERT
  WITH CHECK (true);

-- Allow reading reset tokens
DROP POLICY IF EXISTS "Allow reading password resets" ON password_resets;
CREATE POLICY "Allow reading password resets"
  ON password_resets FOR SELECT
  USING (true);

-- Allow updating reset tokens (marking as used upon successful password reset)
DROP POLICY IF EXISTS "Allow updating password resets" ON password_resets;
CREATE POLICY "Allow updating password resets"
  ON password_resets FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- ============================================
-- ADMIN AUDIT LOGS TABLE
-- Tracks security events, admin logins, and password resets
-- ============================================
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_email TEXT NOT NULL,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'success',
  details JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for audit logs
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert admin audit logs" ON admin_audit_logs;
CREATE POLICY "Public can insert admin audit logs"
  ON admin_audit_logs FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can view audit logs" ON admin_audit_logs;
CREATE POLICY "Public can view audit logs"
  ON admin_audit_logs FOR SELECT
  USING (true);

-- ============================================
-- RPC FUNCTION: request_admin_password_reset
-- Validates that the account is an administrator, generates a 6-digit code,
-- invalidates previous codes, records the request, and logs the audit event.
-- ============================================
CREATE OR REPLACE FUNCTION request_admin_password_reset(
  p_email TEXT
) RETURNS JSONB AS $$
DECLARE
  v_user_id UUID;
  v_is_admin BOOLEAN;
  v_code VARCHAR(10);
  v_token TEXT;
  v_expires TIMESTAMPTZ;
  v_reset_id UUID;
BEGIN
  -- 1. Check if user exists and is project admin
  SELECT id, is_project_admin INTO v_user_id, v_is_admin
  FROM auth.users
  WHERE LOWER(email) = LOWER(TRIM(p_email));

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'No se encontró ninguna cuenta registrada con este correo electrónico.'
    );
  END IF;

  IF NOT v_is_admin THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Acceso denegado: Esta cuenta no posee permisos de administrador para restablecer clave.'
    );
  END IF;

  -- 2. Invalidate previous pending codes for this email
  UPDATE password_resets
  SET used = true,
      updated_at = NOW()
  WHERE LOWER(email) = LOWER(TRIM(p_email))
    AND used = false;

  -- 3. Generate 6-digit code and token
  v_code := lpad(floor(random() * 900000 + 100000)::text, 6, '0');
  v_token := gen_random_uuid()::text;
  v_expires := NOW() + INTERVAL '15 minutes';

  -- 4. Store reset request
  INSERT INTO password_resets (email, code, token, expires_at, used)
  VALUES (LOWER(TRIM(p_email)), v_code, v_token, v_expires, false)
  RETURNING id INTO v_reset_id;

  -- 5. Audit log
  INSERT INTO admin_audit_logs (admin_email, event_type, status, details)
  VALUES (
    LOWER(TRIM(p_email)),
    'PASSWORD_RESET_REQUESTED',
    'success',
    jsonb_build_object('reset_id', v_reset_id, 'expires_at', v_expires)
  );

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Código de verificación generado exitosamente.',
    'expires_at', v_expires,
    'code', v_code
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- RPC FUNCTION: reset_admin_password_direct
-- Safely verifies the code, hashes the new password with bcrypt,
-- updates auth.users, marks code as consumed, and writes to audit log.
-- ============================================
CREATE OR REPLACE FUNCTION reset_admin_password_direct(
  p_email TEXT,
  p_code TEXT,
  p_new_password TEXT
) RETURNS JSONB AS $$
DECLARE
  v_user_id UUID;
  v_is_admin BOOLEAN;
  v_token_id UUID;
  v_hashed TEXT;
BEGIN
  -- 1. Check if user exists and is project admin
  SELECT id, is_project_admin INTO v_user_id, v_is_admin
  FROM auth.users
  WHERE LOWER(email) = LOWER(TRIM(p_email));

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No existe una cuenta registrada con este correo.');
  END IF;

  IF NOT v_is_admin THEN
    RETURN jsonb_build_object('success', false, 'error', 'La cuenta especificada no posee privilegios de administrador.');
  END IF;

  -- 2. Verify code in password_resets
  SELECT id INTO v_token_id
  FROM password_resets
  WHERE LOWER(email) = LOWER(TRIM(p_email))
    AND TRIM(code) = TRIM(p_code)
    AND used = false
    AND expires_at > NOW()
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_token_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'El código de verificación es inválido o ha expirado.');
  END IF;

  -- 3. Hash password using crypt and gen_salt (blowfish standard bcrypt 10 rounds)
  v_hashed := crypt(p_new_password, gen_salt('bf', 10));

  -- 4. Update password in auth.users
  UPDATE auth.users
  SET password = v_hashed,
      updated_at = NOW()
  WHERE id = v_user_id;

  -- 5. Mark reset token as used
  UPDATE password_resets
  SET used = true,
      used_at = NOW(),
      updated_at = NOW()
  WHERE id = v_token_id;

  -- 6. Log audit event
  INSERT INTO admin_audit_logs (admin_email, event_type, status, details)
  VALUES (
    LOWER(TRIM(p_email)),
    'PASSWORD_RESET_COMPLETED',
    'success',
    jsonb_build_object('user_id', v_user_id, 'method', 'verified_code_reset')
  );

  RETURN jsonb_build_object('success', true, 'message', '¡Contraseña restablecida exitosamente! Ya puedes iniciar sesión con tu nueva clave.');
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
