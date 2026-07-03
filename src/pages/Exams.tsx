import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { getBreadcrumbSchema } from "@/components/seo/schemas";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, Calendar, ExternalLink } from "lucide-react";
import { SiteText } from "@/components/common/SiteText";

const Exams = () => {
  const { data: exams, isLoading } = useQuery({
    queryKey: ["exams-listing"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("*")
        .eq("status", "active")
        .order("is_popular", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <Layout>
      <SEOHead
        title="Entrance Exams in India 2026 – JEE, NEET, CAT, CLAT & More"
        description="Complete guide to all major entrance exams in India. Get exam dates, eligibility, syllabus, cutoffs and preparation tips."
        canonical="/exams"
        jsonLd={getBreadcrumbSchema([
          { name: "Home", url: "/" },
          { name: "Entrance Exams", url: "/exams" },
        ])}
      />
      <div className="container mx-auto px-4 py-12">
        <div className="mb-8">
          <SiteText as="h1" contentKey="exams_page.title" className="text-3xl font-bold text-foreground" />
          <SiteText as="p" contentKey="exams_page.description" className="mt-2 text-muted-foreground block" />
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        ) : exams && exams.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {exams.map((exam) => (
              <Link key={exam.id} to={`/exams/${exam.slug || exam.id}`}>
                <Card className="h-full transition-shadow hover:shadow-lg">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg">{exam.name}</CardTitle>
                      {exam.is_popular && (
                        <Badge variant="secondary">Popular</Badge>
                      )}
                    </div>
                    {exam.full_name && (
                      <p className="text-sm text-muted-foreground">{exam.full_name}</p>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    {exam.conducting_body && (
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0" />
                        <span>{exam.conducting_body}</span>
                      </div>
                    )}
                    {exam.exam_date && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 shrink-0" />
                        <span>{exam.exam_date}</span>
                      </div>
                    )}
                    {exam.mode && (
                      <div className="flex items-center gap-2">
                        <ExternalLink className="h-4 w-4 shrink-0" />
                        <span>Mode: {exam.mode}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <div className="py-16 text-center">
            <FileText className="mx-auto h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 text-lg font-medium">No exams found</h3>
            <p className="mt-1 text-sm text-muted-foreground">Check back later for updates.</p>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Exams;
