DROP POLICY IF EXISTS "Users can insert prospects" ON public.prospects;
CREATE POLICY "Users can insert prospects" ON public.prospects
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR (
      created_by = (SELECT auth.uid())
      AND (assigned_to IS NULL OR assigned_to = (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users can insert leads" ON public.erp_leads;
CREATE POLICY "Users can insert leads" ON public.erp_leads
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR (
      created_by = (SELECT auth.uid())
      AND (assigned_to IS NULL OR assigned_to = (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Anyone can submit leads" ON public.leads;
CREATE POLICY "Anyone can submit leads" ON public.leads
  FOR INSERT TO public
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR (
      status = 'new'
      AND deleted_at IS NULL
      AND assigned_to IS NULL
      AND notes IS NULL
      AND follow_up_date IS NULL
      AND (lead_stage IS NULL OR lead_stage = 'new')
      AND reminder_flag IS NOT TRUE
      AND is_duplicate IS NOT TRUE
      AND merged_into IS NULL
      AND length(btrim(name)) BETWEEN 2 AND 100
      AND length(btrim(COALESCE(phone, ''))) BETWEEN 10 AND 15
      AND (email IS NULL OR (length(email) <= 255 AND email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'))
      AND (course_interest IS NULL OR length(course_interest) <= 100)
      AND (city IS NULL OR length(city) <= 100)
      AND (source_page IS NULL OR length(source_page) <= 200)
    )
  );

DROP POLICY IF EXISTS "Anyone can log attempts" ON public.login_attempts;
CREATE POLICY "Anyone can log attempts" ON public.login_attempts
  FOR INSERT TO public
  WITH CHECK (
    email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
    AND ip_address IS NULL
    AND user_agent IS NULL
    AND (success IS FALSE OR (SELECT auth.uid()) IS NOT NULL)
  );

DROP POLICY IF EXISTS "Public can read SEO settings" ON public.seo_settings;
CREATE POLICY "Public can read SEO settings" ON public.seo_settings
  FOR SELECT TO public
  USING (page_path LIKE '/%' OR page_path = '__site_content__');

DROP POLICY IF EXISTS "Anyone can read redirects" ON public.slug_redirects;
CREATE POLICY "Anyone can read redirects" ON public.slug_redirects
  FOR SELECT TO public
  USING (entity_type = 'college');

DROP POLICY IF EXISTS "Auth users can upload media" ON storage.objects;
CREATE POLICY "Auth users can upload media" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'media'
    AND owner_id = (SELECT auth.uid()::text)
  );

DROP POLICY IF EXISTS "Auth users can delete media" ON storage.objects;
CREATE POLICY "Auth users can delete media" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'media'
    AND (
      owner_id = (SELECT auth.uid()::text)
      OR public.is_admin((SELECT auth.uid()))
    )
  );