-- Aarambh Veda: Public categories table (Super Admin-managed via CMS)
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text,
  icon text NOT NULL DEFAULT 'Cpu',
  color text NOT NULL DEFAULT 'bg-blue-500',
  college_count integer DEFAULT 0,
  sort_order integer DEFAULT 0,
  is_visible boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Public can read visible categories
CREATE POLICY "Public can read visible categories"
  ON public.categories FOR SELECT
  USING (is_visible = true OR public.can_manage_content(auth.uid()));

-- Staff can manage categories
CREATE POLICY "Staff can manage categories"
  ON public.categories FOR ALL TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));
