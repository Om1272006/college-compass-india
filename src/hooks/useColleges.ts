import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface DbCollege {
  id: number;
  slug: string | null;
  code: string | null;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  category: string | null;
  type: string | null;
  established: number | null;
  approvals: string[] | null;
  campus_area: number | null;
  campusArea?: number;
  courses: string[] | null;
  avg_fees: number | null;
  avgFees?: number;
  admission_exams: string[] | null;
  admissionExams?: string[];
  highest_package: number | null;
  highestPackage?: number;
  avg_package: number | null;
  avgPackage?: number;
  top_recruiters: string[] | null;
  topRecruiters?: string[];
  infrastructure: string[] | null;
  rating: number | null;
  image_url: string | null;
  description: string | null;
}

export function useColleges(options?: {
  search?: string;
  state?: string;
  city?: string;
  category?: string;
  categories?: string[];
  type?: string;
  sortBy?: string;
  limit?: number;
  offset?: number;
}) {
  return useQuery({
    queryKey: ["colleges", options],
    queryFn: async () => {
      let query = supabase
        .from("colleges")
        .select("*", { count: "exact" })
        .is("deleted_at", null)
        .eq("publish_status", "published");

      if (options?.search) {
        query = query.or(
          `name.ilike.%${options.search}%,city.ilike.%${options.search}%,state.ilike.%${options.search}%`
        );
      }

      if (options?.state) {
        query = query.eq("state", options.state);
      }

      if (options?.city) {
        query = query.eq("city", options.city);
      }

      if (options?.category) {
        query = query.eq("category", options.category);
      }

      if (options?.categories && options.categories.length > 0) {
        query = query.in("category", options.categories);
      }

      if (options?.type) {
        query = query.eq("type", options.type);
      }

      // Sorting
      switch (options?.sortBy) {
        case "rating":
          query = query.order("rating", { ascending: false, nullsFirst: false });
          break;
        case "fees-low":
          query = query.order("avg_fees", { ascending: true, nullsFirst: false });
          break;
        case "fees-high":
          query = query.order("avg_fees", { ascending: false, nullsFirst: false });
          break;
        case "package":
          query = query.order("avg_package", { ascending: false, nullsFirst: false });
          break;
        case "name":
          query = query.order("name", { ascending: true });
          break;
        default:
          query = query.order("rating", { ascending: false, nullsFirst: false });
      }

      const limit = options?.limit || 50;
      const offset = options?.offset || 0;
      query = query.range(offset, offset + limit - 1);

      const { data, error, count } = await query;
      if (error) throw error;
      return { colleges: (data as DbCollege[]) || [], total: count || 0 };
    },
  });
}

export function useCollege(identifier?: string) {
  return useQuery({
    queryKey: ["college", identifier],
    queryFn: async () => {
      const isNumericId = /^\d+$/.test(identifier || "");
      const { data, error } = await supabase
        .from("colleges")
        .select("*")
        .or(isNumericId ? `id.eq.${identifier},slug.eq.${identifier}` : `slug.eq.${identifier}`)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      return data as DbCollege | null;
    },
    enabled: !!identifier,
  });
}

export function useTopColleges(limit = 6) {
  return useQuery({
    queryKey: ["top-colleges", limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("colleges")
        .select("*")
        .is("deleted_at", null)
        .eq("publish_status", "published")
        .not("rating", "is", null)
        .order("rating", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data as DbCollege[]) || [];
    },
  });
}

export function useCollegeCount() {
  return useQuery({
    queryKey: ["college-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("colleges")
        .select("*", { count: "exact", head: true })
        .is("deleted_at", null)
        .eq("publish_status", "published");
      if (error) throw error;
      return count || 0;
    },
  });
}

export function useCollegeStates() {
  return useQuery({
    queryKey: ["college-states-distinct"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("colleges")
        .select("state")
        .is("deleted_at", null)
        .eq("publish_status", "published")
        .not("state", "is", null);
      if (error) throw error;
      const unique = [...new Set((data || []).map(d => d.state).filter(Boolean))].sort();
      return unique as string[];
    },
    staleTime: 10 * 60 * 1000,
  });
}

export function useAllColleges() {
  return useQuery({
    queryKey: ["all-colleges"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("colleges")
        .select("id, name, city, state, type, established, campus_area, avg_fees, avg_package, highest_package, admission_exams, top_recruiters, courses, approvals, infrastructure, rating, description")
        .is("deleted_at", null)
        .eq("publish_status", "published")
        .order("rating", { ascending: false, nullsFirst: false });
      if (error) throw error;
      // Map snake_case to camelCase for UI components
      const typedData = data as Array<{
  id: number;
  name: string;
  city: string | null;
  state: string | null;
  type: string | null;
  established: number | null;
  campus_area: number | null;
  avg_fees: number | null;
  avg_package: number | null;
  highest_package: number | null;
  admission_exams: string[] | null;
  top_recruiters: string[] | null;
  courses: string[] | null;
  approvals: string[] | null;
  infrastructure: string[] | null;
  rating: number | null;
  description: string | null;
}> || [];
      return typedData.map(c => ({
        ...c,
        campusArea: c.campus_area,
        avgFees: c.avg_fees,
        avgPackage: c.avg_package,
        highestPackage: c.highest_package,
        admissionExams: c.admission_exams,
        topRecruiters: c.top_recruiters,
      })) as DbCollege[];
    },
    staleTime: 5 * 60 * 1000,
  });
}
