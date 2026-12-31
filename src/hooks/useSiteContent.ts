import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  SITE_CONTENT_DEFAULTS,
  SITE_CONTENT_PAGE_PATH,
  SITE_CONTENT_STYLES_KEY,
  type FieldStyle,
  type SiteContentKey,
} from "@/lib/siteContent";

// Text values live at top-level keys. Style overrides live under
// `__styles: { [key]: FieldStyle }`.
export type ContentMap = Record<string, string | Record<string, FieldStyle> | undefined> & {
  __styles?: Record<string, FieldStyle>;
};

const QUERY_KEY = ["site-content"];

async function fetchSiteContent(): Promise<ContentMap> {
  const { data, error } = await supabase
    .from("seo_settings")
    .select("schema_markup")
    .eq("page_path", SITE_CONTENT_PAGE_PATH)
    .maybeSingle();
  if (error && error.code !== "PGRST116") {
    // Don't throw — fall back to defaults so the site never breaks.
    console.warn("[useSiteContent] fetch failed", error);
    return {};
  }
  const map = (data?.schema_markup as ContentMap | null) ?? {};
  return map ?? {};
}

/**
 * Returns the editable content map (key -> string) merged with built-in
 * defaults. Reads are public and cached. Use `useSiteContentValue(key)` for
 * a single value.
 */
export function useSiteContent() {
  const query = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchSiteContent,
    staleTime: 60 * 1000,
  });

  const get = (key: SiteContentKey): string =>
    (query.data?.[key] ?? SITE_CONTENT_DEFAULTS[key] ?? "") as string;

  const getStyle = (key: SiteContentKey): FieldStyle =>
    (query.data?.[SITE_CONTENT_STYLES_KEY]?.[key] as FieldStyle | undefined) ?? {};

  return { ...query, get, getStyle };
}

export function useSiteContentValue(key: SiteContentKey): string {
  const { get } = useSiteContent();
  return get(key);
}

/** Admin-only: replace the entire content map. */
export function useUpdateSiteContent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (next: ContentMap) => {
      const { error } = await supabase
        .from("seo_settings")
        .upsert(
          {
            page_path: SITE_CONTENT_PAGE_PATH,
            meta_title: "Site Content (managed)",
            schema_markup: next as unknown as never,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "page_path" }
        );
      if (error) throw error;
      return next;
    },
    onSuccess: (next) => {
      qc.setQueryData(QUERY_KEY, next);
      qc.invalidateQueries({ queryKey: QUERY_KEY });
    },
  });
}