-- Aarambh Veda: Migrate to dual-role system (super_admin, sales_executive)

-- 1. Add sales_executive to enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'sales_executive';

-- 2. Migrate existing user roles
-- Map legacy roles to super_admin
UPDATE public.user_roles
SET role = 'super_admin'::public.app_role
WHERE role IN ('admin', 'content_manager', 'seo_manager', 'editor');

-- Map lead_manager to sales_executive
UPDATE public.user_roles
SET role = 'sales_executive'::public.app_role
WHERE role = 'lead_manager'::public.app_role;

-- 3. Update RBAC helper functions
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
      AND role = 'super_admin'::public.app_role
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_content(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_super_admin(_user_id);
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
      AND role IN ('super_admin'::public.app_role, 'sales_executive'::public.app_role)
  );
$$;

-- 4. Clean up legacy role-based RLS
-- (Note: RLS policies using can_manage_content already reference the updated function)
