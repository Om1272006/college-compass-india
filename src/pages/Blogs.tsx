import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { getBreadcrumbSchema } from "@/components/seo/schemas";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { SiteText } from "@/components/common/SiteText";

interface PublicBlog {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  category: string | null;
  cover_image: string | null;
  published_at: string | null;
  created_at: string;
}

const Blogs = () => {
  const { data: blogs, isLoading } = useQuery({
    queryKey: ["public-blogs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blogs")
        .select("id, title, slug, excerpt, category, cover_image, published_at, created_at")
        .eq("status", "published")
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  return (
    <Layout>
      <SEOHead
        title="Blog – Aarambh Veda | Education, Admissions & Career Insights"
        description="Read the latest articles on college admissions, entrance exams, careers and education from Aarambh Veda."
        canonical="/blog"
        jsonLd={getBreadcrumbSchema([
          { name: "Home", url: "/" },
          { name: "Blog", url: "/blog" },
        ])}
      />
      <div className="container mx-auto px-4 py-12">
        <div className="mb-8">
          <SiteText as="h1" contentKey="blogs_page.title" className="text-3xl font-bold text-foreground" />
          <SiteText as="p" contentKey="blogs_page.description" className="mt-2 text-muted-foreground block" />
        </div>

        {isLoading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-72 w-full" />
            ))}
          </div>
        ) : !blogs || blogs.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            No blog posts yet. Check back soon!
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {blogs.map((b: PublicBlog) => (
              <Link key={b.id} to={`/blog/${b.slug || b.id}`}>
                <Card className="h-full overflow-hidden hover:shadow-lg transition-shadow group">
                  {b.cover_image && (
                    <div className="aspect-video overflow-hidden bg-muted">
                      <img
                        src={b.cover_image}
                        alt={b.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                  )}
                  <CardContent className="p-5">
                    {b.category && (
                      <Badge variant="outline" className="mb-2 capitalize">{b.category}</Badge>
                    )}
                    <h2 className="text-lg font-semibold leading-snug line-clamp-2 group-hover:text-primary">
                      {b.title}
                    </h2>
                    {b.excerpt && (
                      <p className="mt-2 text-sm text-muted-foreground line-clamp-3">{b.excerpt}</p>
                    )}
                    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(b.published_at || b.created_at), "MMM d, yyyy")}
                      </span>
                      <span className="flex items-center gap-1 text-primary font-medium">
                        Read more <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Blogs;