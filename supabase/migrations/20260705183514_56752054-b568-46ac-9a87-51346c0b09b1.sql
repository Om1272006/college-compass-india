
UPDATE public.colleges c
SET slug = regexp_replace(
      regexp_replace(lower(trim(c.name)), '[^a-z0-9]+', '-', 'g'),
      '(^-+|-+$)', '', 'g'
    ) || '-' || c.id
WHERE (c.slug IS NULL OR c.slug = '' OR c.slug ~ '^[0-9]+$')
  AND c.name IS NOT NULL;
