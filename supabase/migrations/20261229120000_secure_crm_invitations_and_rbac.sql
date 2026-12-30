-- Aarambh Veda: Secure CRM Invitations, Role-Based Access Control (RBAC), and Audit Logging
-- Fixes critical privilege escalation in public.is_admin(), hashes invitation tokens,
-- enforces role hierarchy on invitations/user_roles/profiles, and adds SECURITY DEFINER RPCs.

CREATE EXTENSION IF NOT EXISTS pgcrypto SCHEMA extensions;

-- ============================================================================
-- 1. ROLE HELPER FUNCTIONS (SECURITY DEFINER, strict search_path)
-- ============================================================================

-- CRITICAL FIX: Previously is_admin() returned TRUE for ANY row in user_roles,
-- including the default 'user' role assigned to every public signup!
-- Restrict is_admin() strictly to 'super_admin' and 'admin'.
CREATE OR REPLACE FUNCTION public.is_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('super_admin'::public.app_role, 'admin'::public.app_role)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = 'super_admin'::public.app_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role <> 'user'::public.app_role
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_content(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN (
        'super_admin'::public.app_role,
        'admin'::public.app_role,
        'content_manager'::public.app_role,
        'seo_manager'::public.app_role,
        'editor'::public.app_role
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_leads(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN (
        'super_admin'::public.app_role,
        'admin'::public.app_role,
        'lead_manager'::public.app_role
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_super_admin(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_staff(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_manage_content(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_access_leads(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_super_admin(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_manage_content(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_access_leads(UUID) TO anon, authenticated, service_role;

-- ============================================================================
-- 2. PRESERVE LEGITIMATE EMPLOYEE ACCESS ON CONTENT & LEAD TABLES
--    while keeping public 'user' accounts completely locked out.
-- ============================================================================

-- Colleges
DROP POLICY IF EXISTS "Admins can insert colleges" ON public.colleges;
DROP POLICY IF EXISTS "Admins can update colleges" ON public.colleges;
CREATE POLICY "Staff can insert colleges"
  ON public.colleges FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can update colleges"
  ON public.colleges FOR UPDATE TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));

-- Blogs
DROP POLICY IF EXISTS "Public can read published blogs" ON public.blogs;
DROP POLICY IF EXISTS "Admins can insert blogs" ON public.blogs;
DROP POLICY IF EXISTS "Admins can update blogs" ON public.blogs;
DROP POLICY IF EXISTS "Admins can delete blogs" ON public.blogs;
CREATE POLICY "Public can read published blogs"
  ON public.blogs FOR SELECT
  USING (status = 'published' OR public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can insert blogs"
  ON public.blogs FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can update blogs"
  ON public.blogs FOR UPDATE TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Admins can delete blogs"
  ON public.blogs FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

-- Testimonials
DROP POLICY IF EXISTS "Public can read visible testimonials" ON public.testimonials;
DROP POLICY IF EXISTS "Admins can insert testimonials" ON public.testimonials;
DROP POLICY IF EXISTS "Admins can update testimonials" ON public.testimonials;
DROP POLICY IF EXISTS "Admins can delete testimonials" ON public.testimonials;
CREATE POLICY "Public can read visible testimonials"
  ON public.testimonials FOR SELECT
  USING (is_visible = true OR public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can insert testimonials"
  ON public.testimonials FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can update testimonials"
  ON public.testimonials FOR UPDATE TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Admins can delete testimonials"
  ON public.testimonials FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

-- Banners
DROP POLICY IF EXISTS "Public can read active banners" ON public.banners;
DROP POLICY IF EXISTS "Admins can insert banners" ON public.banners;
DROP POLICY IF EXISTS "Admins can update banners" ON public.banners;
DROP POLICY IF EXISTS "Admins can delete banners" ON public.banners;
CREATE POLICY "Public can read active banners"
  ON public.banners FOR SELECT
  USING (is_active = true OR public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can insert banners"
  ON public.banners FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can update banners"
  ON public.banners FOR UPDATE TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Admins can delete banners"
  ON public.banners FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

-- Courses
DROP POLICY IF EXISTS "Admins can insert courses" ON public.courses;
DROP POLICY IF EXISTS "Admins can update courses" ON public.courses;
DROP POLICY IF EXISTS "Admins can delete courses" ON public.courses;
CREATE POLICY "Staff can insert courses"
  ON public.courses FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can update courses"
  ON public.courses FOR UPDATE TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Admins can delete courses"
  ON public.courses FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

-- Exams
DROP POLICY IF EXISTS "Admins can insert exams" ON public.exams;
DROP POLICY IF EXISTS "Admins can update exams" ON public.exams;
DROP POLICY IF EXISTS "Admins can delete exams" ON public.exams;
CREATE POLICY "Staff can insert exams"
  ON public.exams FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can update exams"
  ON public.exams FOR UPDATE TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Admins can delete exams"
  ON public.exams FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

-- SEO settings
DROP POLICY IF EXISTS "Admins can manage SEO settings" ON public.seo_settings;
CREATE POLICY "Staff can manage SEO settings"
  ON public.seo_settings FOR ALL TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));

-- Media library
DROP POLICY IF EXISTS "Admins can view media" ON public.media_library;
DROP POLICY IF EXISTS "Admins can insert media" ON public.media_library;
DROP POLICY IF EXISTS "Admins can update media" ON public.media_library;
DROP POLICY IF EXISTS "Admins can delete media" ON public.media_library;
CREATE POLICY "Staff can view media"
  ON public.media_library FOR SELECT TO authenticated
  USING (public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can insert media"
  ON public.media_library FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can update media"
  ON public.media_library FOR UPDATE TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));
CREATE POLICY "Admins can delete media"
  ON public.media_library FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

-- College versions
DROP POLICY IF EXISTS "Admins can view versions" ON public.college_versions;
DROP POLICY IF EXISTS "Admins can insert versions" ON public.college_versions;
CREATE POLICY "Staff can view versions"
  ON public.college_versions FOR SELECT TO authenticated
  USING (public.can_manage_content(auth.uid()));
CREATE POLICY "Staff can insert versions"
  ON public.college_versions FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_content(auth.uid()));

-- Slug redirects
DROP POLICY IF EXISTS "Admins can manage redirects" ON public.slug_redirects;
CREATE POLICY "Staff can manage redirects"
  ON public.slug_redirects FOR ALL TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));

-- Leads (public website leads — admins & lead_managers only, never regular 'user')
DROP POLICY IF EXISTS "Admins can view leads" ON public.leads;
DROP POLICY IF EXISTS "Admins can update leads" ON public.leads;
CREATE POLICY "Lead staff can view leads"
  ON public.leads FOR SELECT TO authenticated
  USING (public.can_access_leads(auth.uid()));
CREATE POLICY "Lead staff can update leads"
  ON public.leads FOR UPDATE TO authenticated
  USING (public.can_access_leads(auth.uid()))
  WITH CHECK (public.can_access_leads(auth.uid()));

-- Lead status history
DROP POLICY IF EXISTS "Admins can view lead history" ON public.lead_status_history;
DROP POLICY IF EXISTS "Admins can insert lead history" ON public.lead_status_history;
CREATE POLICY "Lead staff can view lead history"
  ON public.lead_status_history FOR SELECT TO authenticated
  USING (public.can_access_leads(auth.uid()));
CREATE POLICY "Lead staff can insert lead history"
  ON public.lead_status_history FOR INSERT TO authenticated
  WITH CHECK (public.can_access_leads(auth.uid()));

-- Restrict activity_logs strictly to admins (never employees or public users)
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.activity_logs;
CREATE POLICY "Admins can view audit logs"
  ON public.activity_logs FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));
CREATE POLICY "Admins can insert audit logs"
  ON public.activity_logs FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin(auth.uid())
    AND (user_id IS NULL OR user_id = auth.uid())
  );

-- Ensure erp_leads / prospects inserts require staff (not random public signups)
DROP POLICY IF EXISTS "Users can insert prospects" ON public.prospects;
CREATE POLICY "Users can insert prospects"
  ON public.prospects FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.is_staff((SELECT auth.uid()))
      AND created_by = (SELECT auth.uid())
      AND (assigned_to IS NULL OR assigned_to = (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users can insert leads" ON public.erp_leads;
CREATE POLICY "Users can insert leads"
  ON public.erp_leads FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.is_staff((SELECT auth.uid()))
      AND created_by = (SELECT auth.uid())
      AND (assigned_to IS NULL OR assigned_to = (SELECT auth.uid()))
    )
  );

-- ============================================================================
-- 3. HARDEN public.user_roles (RBAC enforcement + defense-in-depth trigger)
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Super admins can manage roles" ON public.user_roles;

CREATE POLICY "Users can view own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Super admins can manage roles"
  ON public.user_roles FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.enforce_user_role_security()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role TEXT := COALESCE(auth.role(), '');
  v_trusted_invite BOOLEAN := current_setting('app.trusted_invite_accept', true) = '1';
  v_is_super BOOLEAN := public.is_super_admin(auth.uid());
BEGIN
  -- Allow trusted server paths: service_role, DB triggers (no JWT role), and invitation acceptance RPC
  IF v_trusted_invite OR v_actor_role IN ('', 'service_role') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- Only super_admin can directly mutate user_roles
  IF NOT v_is_super THEN
    RAISE EXCEPTION 'Only Super Admins can modify user roles.'
      USING ERRCODE = '42501';
  END IF;

  -- Prevent deleting the last remaining super_admin
  IF TG_OP = 'DELETE' AND OLD.role = 'super_admin'::public.app_role THEN
    IF (SELECT count(*) FROM public.user_roles WHERE role = 'super_admin'::public.app_role) <= 1 THEN
      RAISE EXCEPTION 'Cannot remove the last Super Admin account.'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_user_role_security ON public.user_roles;
CREATE TRIGGER trg_enforce_user_role_security
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_user_role_security();

-- Ensure handle_new_user trigger can safely insert the default 'user' role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('app.trusted_invite_accept', '1', true);

  INSERT INTO public.profiles (user_id, email, display_name, full_name)
  VALUES (
    NEW.id,
    lower(btrim(NEW.email)),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'display_name'), ''), split_part(NEW.email, '@', 1)),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'full_name'), ''), NULLIF(btrim(NEW.raw_user_meta_data->>'display_name'), ''), split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ============================================================================
-- 4. HARDEN public.profiles
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update non-super-admin profiles" ON public.profiles;
DROP POLICY IF EXISTS "Super admins can manage profiles" ON public.profiles;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND COALESCE(is_active, true) = true);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can update non-super-admin profiles"
  ON public.profiles FOR UPDATE TO authenticated
  USING (
    public.is_admin(auth.uid())
    AND NOT public.is_super_admin(user_id)
  )
  WITH CHECK (
    public.is_admin(auth.uid())
    AND NOT public.is_super_admin(user_id)
  );

CREATE POLICY "Super admins can manage profiles"
  ON public.profiles FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.protect_profile_security_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role TEXT := COALESCE(auth.role(), '');
  v_trusted_invite BOOLEAN := current_setting('app.trusted_invite_accept', true) = '1';
BEGIN
  IF v_trusted_invite OR v_actor_role IN ('', 'service_role') THEN
    RETURN NEW;
  END IF;

  -- Prevent users from changing user_id or email on their own profile
  IF NEW.user_id <> OLD.user_id THEN
    RAISE EXCEPTION 'Cannot change profile owner.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_admin(auth.uid()) THEN
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Only administrators can change account active status.' USING ERRCODE = '42501';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Cannot modify account email directly.' USING ERRCODE = '42501';
    END IF;
  ELSIF NOT public.is_super_admin(auth.uid()) AND public.is_super_admin(OLD.user_id) THEN
    RAISE EXCEPTION 'Admins cannot modify Super Admin profiles.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_security_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_security_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_security_columns();

-- ============================================================================
-- 5. UPGRADE public.invitations (hashed tokens, delivery status, audit fields)
-- ============================================================================

ALTER TABLE public.invitations
  ALTER COLUMN token DROP NOT NULL,
  ALTER COLUMN token SET DEFAULT NULL;

ALTER TABLE public.invitations
  ADD COLUMN IF NOT EXISTS token_hash TEXT,
  ADD COLUMN IF NOT EXISTS accepted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS revoked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS email_delivery_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS email_error TEXT,
  ADD COLUMN IF NOT EXISTS resend_email_id TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'invitations_email_delivery_status_check'
  ) THEN
    ALTER TABLE public.invitations
      ADD CONSTRAINT invitations_email_delivery_status_check
      CHECK (email_delivery_status IN ('pending', 'sent', 'failed'));
  END IF;
END $$;

-- Internal SHA-256 token hashing helper
CREATE OR REPLACE FUNCTION public.hash_invitation_token(_token TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, extensions
AS $$
  SELECT encode(extensions.digest(lower(btrim(_token)), 'sha256'), 'hex');
$$;

REVOKE ALL ON FUNCTION public.hash_invitation_token(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hash_invitation_token(TEXT) TO service_role;

-- Backfill hashes for any legacy rows that still have plaintext tokens, then clear plaintext tokens
UPDATE public.invitations
SET token_hash = public.hash_invitation_token(token)
WHERE token IS NOT NULL
  AND token_hash IS NULL;

UPDATE public.invitations
SET token = NULL
WHERE token IS NOT NULL
  AND token_hash IS NOT NULL;

-- Mark previously expired pending invitations accurately before adding unique pending index
UPDATE public.invitations
SET status = 'expired'::public.invitation_status,
    updated_at = now()
WHERE status = 'pending'::public.invitation_status
  AND expires_at <= now();

-- Ensure email is normalized on existing rows
UPDATE public.invitations
SET email = lower(btrim(email))
WHERE email <> lower(btrim(email));

CREATE UNIQUE INDEX IF NOT EXISTS idx_invitations_token_hash_unique
  ON public.invitations (token_hash)
  WHERE token_hash IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_invitations_unique_pending_email
  ON public.invitations (lower(btrim(email)))
  WHERE status = 'pending'::public.invitation_status;

CREATE INDEX IF NOT EXISTS idx_invitations_status_expires
  ON public.invitations (status, expires_at);

CREATE INDEX IF NOT EXISTS idx_invitations_email_lower
  ON public.invitations (lower(btrim(email)));

DROP TRIGGER IF EXISTS update_invitations_updated_at ON public.invitations;
CREATE TRIGGER update_invitations_updated_at
  BEFORE UPDATE ON public.invitations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Lock down RLS on public.invitations
DROP POLICY IF EXISTS "Admins can manage invitations" ON public.invitations;
DROP POLICY IF EXISTS "Admins can view invitations" ON public.invitations;
DROP POLICY IF EXISTS "Admins can insert invitations" ON public.invitations;
DROP POLICY IF EXISTS "Admins can update invitations" ON public.invitations;
DROP POLICY IF EXISTS "Super admins can delete invitations" ON public.invitations;

CREATE POLICY "Admins can view invitations"
  ON public.invitations FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      AND role <> 'super_admin'::public.app_role
    )
  );

CREATE POLICY "Admins can insert invitations"
  ON public.invitations FOR INSERT TO authenticated
  WITH CHECK (
    invited_by = auth.uid()
    AND status = 'pending'::public.invitation_status
    AND role <> 'user'::public.app_role
    AND (
      public.is_super_admin(auth.uid())
      OR (
        public.has_role(auth.uid(), 'admin'::public.app_role)
        AND role <> 'super_admin'::public.app_role
      )
    )
  );

CREATE POLICY "Admins can update invitations"
  ON public.invitations FOR UPDATE TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      AND role <> 'super_admin'::public.app_role
    )
  )
  WITH CHECK (
    role <> 'user'::public.app_role
    AND (
      public.is_super_admin(auth.uid())
      OR (
        public.has_role(auth.uid(), 'admin'::public.app_role)
        AND role <> 'super_admin'::public.app_role
      )
    )
  );

CREATE POLICY "Super admins can delete invitations"
  ON public.invitations FOR DELETE TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- Column & write privilege restriction:
-- NEVER expose token or token_hash to anon/authenticated roles.
-- Force all invitation mutations through SECURITY DEFINER RPCs (audit + token hashing + hierarchy).
REVOKE ALL ON public.invitations FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.invitations FROM authenticated;
REVOKE SELECT ON public.invitations FROM authenticated;
GRANT SELECT (
  id,
  email,
  role,
  status,
  invited_by,
  expires_at,
  accepted_at,
  accepted_by,
  revoked_at,
  revoked_by,
  email_delivery_status,
  email_sent_at,
  email_error,
  resend_email_id,
  created_at,
  updated_at
) ON public.invitations TO authenticated;

-- ============================================================================
-- 6. SECURITY DEFINER RPCs FOR INVITATION WORKFLOW & AUDIT LOGGING
-- ============================================================================

-- 6a. Create invitation (generates CSPRNG token, stores ONLY SHA-256 hash)
CREATE OR REPLACE FUNCTION public.create_crm_invitation(
  _email TEXT,
  _role public.app_role,
  _expires_in_days INTEGER DEFAULT 7
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_is_super BOOLEAN;
  v_is_admin BOOLEAN;
  v_email TEXT := lower(btrim(COALESCE(_email, '')));
  v_days INTEGER := LEAST(GREATEST(COALESCE(_expires_in_days, 7), 1), 30);
  v_raw_token TEXT;
  v_token_hash TEXT;
  v_inv public.invitations%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;

  v_is_super := public.is_super_admin(v_caller);
  v_is_admin := public.is_admin(v_caller);

  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'Only administrators can create CRM invitations.' USING ERRCODE = '42501';
  END IF;

  IF length(v_email) < 5 OR length(v_email) > 255 OR v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' THEN
    RAISE EXCEPTION 'Please provide a valid email address.' USING ERRCODE = '22023';
  END IF;

  IF _role = 'user'::public.app_role THEN
    RAISE EXCEPTION 'Invalid CRM invitation role.' USING ERRCODE = '22023';
  END IF;

  IF _role = 'super_admin'::public.app_role AND NOT v_is_super THEN
    RAISE EXCEPTION 'Only Super Admins can invite another Super Admin.' USING ERRCODE = '42501';
  END IF;

  -- Prevent users from inviting themselves
  IF EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = v_caller
      AND lower(btrim(email)) = v_email
  ) THEN
    RAISE EXCEPTION 'You cannot send an invitation to your own email address.' USING ERRCODE = '42501';
  END IF;

  -- Expire any stale pending invitations for this email so a fresh one can be issued
  UPDATE public.invitations
  SET status = 'expired'::public.invitation_status,
      updated_at = now()
  WHERE lower(btrim(email)) = v_email
    AND status = 'pending'::public.invitation_status
    AND expires_at <= now();

  -- Block duplicate active pending invitation
  IF EXISTS (
    SELECT 1
    FROM public.invitations
    WHERE lower(btrim(email)) = v_email
      AND status = 'pending'::public.invitation_status
      AND expires_at > now()
  ) THEN
    RAISE EXCEPTION 'An active pending invitation already exists for this email.' USING ERRCODE = '23505';
  END IF;

  v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := public.hash_invitation_token(v_raw_token);

  INSERT INTO public.invitations (
    email,
    token,
    token_hash,
    role,
    status,
    invited_by,
    expires_at,
    email_delivery_status
  )
  VALUES (
    v_email,
    NULL,
    v_token_hash,
    _role,
    'pending'::public.invitation_status,
    v_caller,
    now() + make_interval(days => v_days),
    'pending'
  )
  RETURNING * INTO v_inv;

  INSERT INTO public.activity_logs (user_id, action_type, module, record_id, details)
  VALUES (
    v_caller,
    'invitation_created',
    'invitation',
    v_inv.id::text,
    jsonb_build_object('email', v_inv.email, 'role', v_inv.role::text, 'expires_at', v_inv.expires_at)
  );

  RETURN jsonb_build_object(
    'id', v_inv.id,
    'email', v_inv.email,
    'role', v_inv.role,
    'status', v_inv.status,
    'expires_at', v_inv.expires_at,
    'email_delivery_status', v_inv.email_delivery_status,
    'created_at', v_inv.created_at,
    'token', v_raw_token
  );
END;
$$;

-- 6b. Rotate token for resend (invalidates previous link, refreshes expiry)
CREATE OR REPLACE FUNCTION public.rotate_crm_invitation_token(
  _invitation_id UUID,
  _expires_in_days INTEGER DEFAULT 7
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_is_super BOOLEAN;
  v_is_admin BOOLEAN;
  v_days INTEGER := LEAST(GREATEST(COALESCE(_expires_in_days, 7), 1), 30);
  v_inv public.invitations%ROWTYPE;
  v_raw_token TEXT;
  v_token_hash TEXT;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;

  v_is_super := public.is_super_admin(v_caller);
  v_is_admin := public.is_admin(v_caller);
  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'Only administrators can resend CRM invitations.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv
  FROM public.invitations
  WHERE id = _invitation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_inv.role = 'super_admin'::public.app_role AND NOT v_is_super THEN
    RAISE EXCEPTION 'Only Super Admins can manage Super Admin invitations.' USING ERRCODE = '42501';
  END IF;

  IF v_inv.status = 'accepted'::public.invitation_status THEN
    RAISE EXCEPTION 'This invitation has already been accepted.' USING ERRCODE = '22023';
  END IF;

  IF v_inv.status = 'revoked'::public.invitation_status THEN
    RAISE EXCEPTION 'This invitation was revoked. Create a new invitation instead.' USING ERRCODE = '22023';
  END IF;

  -- Prevent duplicate pending if re-activating an expired invitation
  IF v_inv.status = 'expired'::public.invitation_status AND EXISTS (
    SELECT 1 FROM public.invitations
    WHERE lower(btrim(email)) = lower(btrim(v_inv.email))
      AND status = 'pending'::public.invitation_status
      AND expires_at > now()
      AND id <> v_inv.id
  ) THEN
    RAISE EXCEPTION 'Another active pending invitation already exists for this email.' USING ERRCODE = '23505';
  END IF;

  v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := public.hash_invitation_token(v_raw_token);

  UPDATE public.invitations
  SET token = NULL,
      token_hash = v_token_hash,
      status = 'pending'::public.invitation_status,
      expires_at = now() + make_interval(days => v_days),
      email_delivery_status = 'pending',
      email_error = NULL,
      updated_at = now()
  WHERE id = v_inv.id
  RETURNING * INTO v_inv;

  INSERT INTO public.activity_logs (user_id, action_type, module, record_id, details)
  VALUES (
    v_caller,
    'invitation_resent',
    'invitation',
    v_inv.id::text,
    jsonb_build_object('email', v_inv.email, 'role', v_inv.role::text, 'expires_at', v_inv.expires_at)
  );

  RETURN jsonb_build_object(
    'id', v_inv.id,
    'email', v_inv.email,
    'role', v_inv.role,
    'status', v_inv.status,
    'expires_at', v_inv.expires_at,
    'token', v_raw_token
  );
END;
$$;

-- 6c. Record email delivery outcome
CREATE OR REPLACE FUNCTION public.record_crm_invitation_delivery(
  _invitation_id UUID,
  _delivery_status TEXT,
  _resend_email_id TEXT DEFAULT NULL,
  _error TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_inv public.invitations%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;

  IF NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'Only administrators can update invitation delivery status.' USING ERRCODE = '42501';
  END IF;

  IF _delivery_status NOT IN ('pending', 'sent', 'failed') THEN
    RAISE EXCEPTION 'Invalid email delivery status.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_inv FROM public.invitations WHERE id = _invitation_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_inv.role = 'super_admin'::public.app_role AND NOT public.is_super_admin(v_caller) THEN
    RAISE EXCEPTION 'Only Super Admins can update Super Admin invitations.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.invitations
  SET email_delivery_status = _delivery_status,
      email_sent_at = CASE WHEN _delivery_status = 'sent' THEN now() ELSE email_sent_at END,
      resend_email_id = COALESCE(_resend_email_id, resend_email_id),
      email_error = CASE WHEN _delivery_status = 'failed' THEN left(COALESCE(_error, 'Email delivery failed.'), 500) ELSE NULL END,
      updated_at = now()
  WHERE id = _invitation_id;

  INSERT INTO public.activity_logs (user_id, action_type, module, record_id, details)
  VALUES (
    v_caller,
    CASE WHEN _delivery_status = 'sent' THEN 'invitation_email_sent' ELSE 'invitation_email_failed' END,
    'invitation',
    v_inv.id::text,
    jsonb_build_object(
      'email', v_inv.email,
      'delivery_status', _delivery_status,
      'resend_email_id', _resend_email_id,
      'error', CASE WHEN _delivery_status = 'failed' THEN left(COALESCE(_error, ''), 300) ELSE NULL END
    )
  );
END;
$$;

-- 6d. Revoke invitation
CREATE OR REPLACE FUNCTION public.revoke_crm_invitation(_invitation_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_inv public.invitations%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;

  IF NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'Only administrators can revoke CRM invitations.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv FROM public.invitations WHERE id = _invitation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_inv.role = 'super_admin'::public.app_role AND NOT public.is_super_admin(v_caller) THEN
    RAISE EXCEPTION 'Only Super Admins can revoke Super Admin invitations.' USING ERRCODE = '42501';
  END IF;

  IF v_inv.status = 'accepted'::public.invitation_status THEN
    RAISE EXCEPTION 'Accepted invitations cannot be revoked.' USING ERRCODE = '22023';
  END IF;

  IF v_inv.status = 'revoked'::public.invitation_status THEN
    RETURN jsonb_build_object('id', v_inv.id, 'status', v_inv.status);
  END IF;

  UPDATE public.invitations
  SET status = 'revoked'::public.invitation_status,
      revoked_at = now(),
      revoked_by = v_caller,
      token = NULL,
      updated_at = now()
  WHERE id = v_inv.id
  RETURNING * INTO v_inv;

  INSERT INTO public.activity_logs (user_id, action_type, module, record_id, details)
  VALUES (
    v_caller,
    'invitation_revoked',
    'invitation',
    v_inv.id::text,
    jsonb_build_object('email', v_inv.email, 'role', v_inv.role::text)
  );

  RETURN jsonb_build_object(
    'id', v_inv.id,
    'email', v_inv.email,
    'status', v_inv.status,
    'revoked_at', v_inv.revoked_at
  );
END;
$$;

-- 6e. List invitations safely (never exposes token or token_hash)
CREATE OR REPLACE FUNCTION public.list_crm_invitations()
RETURNS TABLE (
  id UUID,
  email TEXT,
  role public.app_role,
  status public.invitation_status,
  effective_status TEXT,
  invited_by UUID,
  invited_by_name TEXT,
  expires_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  accepted_by UUID,
  revoked_at TIMESTAMPTZ,
  email_delivery_status TEXT,
  email_sent_at TIMESTAMPTZ,
  email_error TEXT,
  resend_email_id TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_is_super BOOLEAN;
BEGIN
  IF v_caller IS NULL OR NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'Only administrators can view CRM invitations.' USING ERRCODE = '42501';
  END IF;

  v_is_super := public.is_super_admin(v_caller);

  RETURN QUERY
  SELECT
    i.id,
    i.email,
    i.role,
    i.status,
    CASE
      WHEN i.status = 'pending'::public.invitation_status AND i.expires_at <= now() THEN 'expired'
      ELSE i.status::text
    END AS effective_status,
    i.invited_by,
    COALESCE(p.full_name, p.display_name, p.email) AS invited_by_name,
    i.expires_at,
    i.accepted_at,
    i.accepted_by,
    i.revoked_at,
    i.email_delivery_status,
    i.email_sent_at,
    i.email_error,
    i.resend_email_id,
    i.created_at,
    i.updated_at
  FROM public.invitations i
  LEFT JOIN public.profiles p ON p.user_id = i.invited_by
  WHERE v_is_super OR i.role <> 'super_admin'::public.app_role
  ORDER BY i.created_at DESC;
END;
$$;

-- 6f. Validate invitation token (safe for unauthenticated invite page)
CREATE OR REPLACE FUNCTION public.validate_crm_invitation(_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token TEXT := lower(btrim(COALESCE(_token, '')));
  v_hash TEXT;
  v_inv public.invitations%ROWTYPE;
BEGIN
  IF v_token !~ '^[a-f0-9]{64}$' THEN
    RETURN jsonb_build_object('valid', false, 'code', 'invalid_token', 'error', 'This invitation link is invalid.');
  END IF;

  v_hash := public.hash_invitation_token(v_token);

  SELECT * INTO v_inv
  FROM public.invitations
  WHERE token_hash = v_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'code', 'not_found', 'error', 'This invitation link is invalid or no longer exists.');
  END IF;

  IF v_inv.status = 'accepted'::public.invitation_status THEN
    RETURN jsonb_build_object('valid', false, 'code', 'already_used', 'error', 'This invitation has already been used.');
  END IF;

  IF v_inv.status = 'revoked'::public.invitation_status THEN
    RETURN jsonb_build_object('valid', false, 'code', 'revoked', 'error', 'This invitation has been revoked by an administrator.');
  END IF;

  IF v_inv.status = 'expired'::public.invitation_status OR v_inv.expires_at <= now() THEN
    RETURN jsonb_build_object('valid', false, 'code', 'expired', 'error', 'This invitation has expired. Ask your administrator for a new invite.');
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'email', v_inv.email,
    'role', v_inv.role,
    'expires_at', v_inv.expires_at
  );
END;
$$;

-- 6g. Claim invitation for authenticated user (verifies verified email match & atomic single-use)
CREATE OR REPLACE FUNCTION public.claim_crm_invitation(_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_user_email TEXT;
  v_email_confirmed_at TIMESTAMPTZ;
  v_full_name TEXT;
  v_token TEXT := lower(btrim(COALESCE(_token, '')));
  v_hash TEXT;
  v_inv public.invitations%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to accept this invitation.' USING ERRCODE = '28000';
  END IF;

  IF v_token !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'This invitation link is invalid.' USING ERRCODE = '22023';
  END IF;

  SELECT u.email, u.email_confirmed_at, COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'display_name')
  INTO v_user_email, v_email_confirmed_at, v_full_name
  FROM auth.users u
  WHERE u.id = v_user_id;

  IF v_user_email IS NULL THEN
    RAISE EXCEPTION 'Could not verify your account.' USING ERRCODE = '28000';
  END IF;

  v_hash := public.hash_invitation_token(v_token);

  SELECT * INTO v_inv
  FROM public.invitations
  WHERE token_hash = v_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invitation link is invalid.' USING ERRCODE = 'P0002';
  END IF;

  IF v_inv.status = 'accepted'::public.invitation_status THEN
    RAISE EXCEPTION 'This invitation has already been used.' USING ERRCODE = '22023';
  END IF;

  IF v_inv.status = 'revoked'::public.invitation_status THEN
    RAISE EXCEPTION 'This invitation has been revoked.' USING ERRCODE = '22023';
  END IF;

  IF v_inv.status = 'expired'::public.invitation_status OR v_inv.expires_at <= now() THEN
    UPDATE public.invitations
    SET status = 'expired'::public.invitation_status, updated_at = now()
    WHERE id = v_inv.id;
    RAISE EXCEPTION 'This invitation has expired.' USING ERRCODE = '22023';
  END IF;

  IF lower(btrim(v_user_email)) <> lower(btrim(v_inv.email)) THEN
    RAISE EXCEPTION 'Signed-in email does not match the invited email address.' USING ERRCODE = '42501';
  END IF;

  IF v_email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'Please verify your email address before accepting this invitation.' USING ERRCODE = '42501';
  END IF;

  -- Atomically mark invitation accepted first (single-use guarantee)
  UPDATE public.invitations
  SET status = 'accepted'::public.invitation_status,
      accepted_at = now(),
      accepted_by = v_user_id,
      token = NULL,
      updated_at = now()
  WHERE id = v_inv.id
    AND status = 'pending'::public.invitation_status
    AND expires_at > now();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invitation is no longer available.' USING ERRCODE = '22023';
  END IF;

  -- Allow role assignment strictly within this trusted transaction
  PERFORM set_config('app.trusted_invite_accept', '1', true);

  INSERT INTO public.profiles (user_id, email, display_name, full_name, is_active)
  VALUES (
    v_user_id,
    lower(btrim(v_inv.email)),
    COALESCE(NULLIF(btrim(v_full_name), ''), split_part(v_inv.email, '@', 1)),
    COALESCE(NULLIF(btrim(v_full_name), ''), split_part(v_inv.email, '@', 1)),
    true
  )
  ON CONFLICT (user_id) DO UPDATE
  SET email = EXCLUDED.email,
      is_active = true,
      updated_at = now();

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user_id, v_inv.role)
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.activity_logs (user_id, action_type, module, record_id, details)
  VALUES (
    v_user_id,
    'invitation_accepted',
    'invitation',
    v_inv.id::text,
    jsonb_build_object('email', v_inv.email, 'role', v_inv.role::text)
  );

  RETURN jsonb_build_object(
    'accepted', true,
    'email', v_inv.email,
    'role', v_inv.role
  );
END;
$$;

-- Restrict RPC execute permissions explicitly
REVOKE ALL ON FUNCTION public.create_crm_invitation(TEXT, public.app_role, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rotate_crm_invitation_token(UUID, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_crm_invitation_delivery(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_crm_invitation(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_crm_invitations() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.validate_crm_invitation(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_crm_invitation(TEXT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_crm_invitation(TEXT, public.app_role, INTEGER) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rotate_crm_invitation_token(UUID, INTEGER) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_crm_invitation_delivery(UUID, TEXT, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_crm_invitation(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.list_crm_invitations() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_crm_invitation(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_crm_invitation(TEXT) TO authenticated, service_role;
