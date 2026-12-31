import { Link } from "react-router-dom";
import { Calendar, ArrowRight, FileText, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSiteContent } from "@/hooks/useSiteContent";
import { SiteText } from "@/components/common/SiteText";

interface PublicExam {
  id: string;
  name: string;
  slug: string;
  full_name: string | null;
  exam_date: string | null;
  conducting_body: string | null;
  mode: string | null;
  is_popular: boolean | null;
  color?: string | null;
}

export function ExamsSection() {
  const { get } = useSiteContent();
  const { data: exams } = useQuery({
    queryKey: ["public-exams"],
    queryFn: async () => {
      const { data } = await supabase
        .from("exams")
        .select("id, name, slug, full_name, exam_date, conducting_body, mode, is_popular")
        .eq("status", "published")
        .order("is_popular", { ascending: false })
        .order("name", { ascending: true })
        .limit(6);
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  return (
    <section className="py-16 bg-secondary/30">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-10">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-2">
              <SiteText contentKey="exams.title" highlight />
            </h2>
            <SiteText
              contentKey="exams.description"
              as="p"
              className="text-muted-foreground"
            />
          </div>
          <Link to="/exams" className="text-primary font-medium flex items-center gap-2 hover:underline">
            View All Exams <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {(exams || []).map((exam: PublicExam) => (
            <Link
              key={exam.name}
              to={`/exams/${exam.slug}`}
              className="bg-card rounded-xl border border-border p-5 card-hover group"
            >
              <div className="flex items-start justify-between mb-4">
                <div className={`w-12 h-12 ${exam.color} rounded-lg flex items-center justify-center`}>
                  <FileText className="w-6 h-6 text-white" />
                </div>
                <Badge variant="secondary">
                  {exam.is_popular ? "Popular" : "Exam"}
                </Badge>
              </div>

              <h3 className="font-semibold text-lg text-foreground group-hover:text-primary transition-colors mb-1">
                {exam.name}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {exam.full_name || ""}
              </p>

              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  {exam.exam_date || "Date TBA"}
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Users className="w-4 h-4" />
                  {exam.conducting_body || ""}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
