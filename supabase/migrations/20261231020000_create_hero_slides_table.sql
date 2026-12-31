-- Aarambh Veda: Hero slides table (Super Admin-managed via CMS)
CREATE TABLE public.hero_slides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  location text,
  image_url text,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;

-- Public can read active hero slides
CREATE POLICY "Public can read active hero slides"
  ON public.hero_slides FOR SELECT
  USING (is_active = true OR public.can_manage_content(auth.uid()));

-- Staff can manage hero slides
CREATE POLICY "Staff can manage hero slides"
  ON public.hero_slides FOR ALL TO authenticated
  USING (public.can_manage_content(auth.uid()))
  WITH CHECK (public.can_manage_content(auth.uid()));
