## Database Changes Required

### 1. Add `college` column to `erp_leads`
```sql
ALTER TABLE public.erp_leads ADD COLUMN IF NOT EXISTS college text;
```

### 2. Create `lead_documents` table
```sql
CREATE TABLE IF NOT EXISTS public.lead_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.erp_leads(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_url text NOT NULL,
  file_type text,
  file_size bigint,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lead_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view lead documents" ON public.lead_documents
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM erp_leads
      WHERE erp_leads.id = lead_documents.lead_id
      AND (erp_leads.assigned_to = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
    )
  );

CREATE POLICY "Users can insert lead documents" ON public.lead_documents
  FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid());

CREATE POLICY "Admins can delete lead documents" ON public.lead_documents
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));
```

### 3. Create storage bucket
```sql
INSERT INTO storage.buckets (id, name, public) VALUES ('lead-documents', 'lead-documents', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can upload lead docs" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'lead-documents');

CREATE POLICY "Anyone can view lead docs" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'lead-documents');

CREATE POLICY "Admins can delete lead docs" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'lead-documents' AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)));
```

### 4. UI Changes
- Update LeadCaptureDetail.tsx to show/edit college field
- Add Documents tab with upload and view functionality