import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Calendar, ArrowLeft } from "lucide-react";
import { format } from "date-fns";

const BlogDetail = () => {
  const { slug } = useParams();

  const { data: blog, isLoading } = useQuery({
    queryKey: ["blog", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blogs")
        .select("*")
        .eq("status", "published")
        .or(`slug.eq.${slug},id.eq.${slug}`)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return (
    <Layout>
      <SEOHead
        title={blog ? `${blog.meta_title || blog.title} – Aarambh Veda` : "Blog – Aarambh Veda"}
        description={blog?.meta_description || blog?.excerpt || "Read our latest article on Aarambh Veda."}
        canonical={`/blog/${slug}`}
      />
      <div className="container mx-auto px-4 py-12 max-w-3xl">
        <Link to="/blog" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to blog
        </Link>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
          </div>
        ) : !blog ? (
          <div className="text-center py-20 text-muted-foreground">
            Blog post not found.
          </div>
        ) : (
          <article>
            {blog.category && (
              <Badge variant="outline" className="mb-3 capitalize">{blog.category}</Badge>
            )}
            <h1 className="text-3xl md:text-4xl font-bold leading-tight text-foreground">
              {blog.title}
            </h1>
            <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="w-4 h-4" />
              {format(new Date(blog.published_at || blog.created_at), "MMMM d, yyyy")}
            </div>

            {blog.cover_image && (
              <img
                src={blog.cover_image}
                alt={blog.title}
                className="mt-6 w-full rounded-lg object-cover aspect-video"
              />
            )}

            {blog.excerpt && (
              <p className="mt-6 text-lg text-muted-foreground italic">{blog.excerpt}</p>
            )}

            <div className="mt-6 prose prose-neutral max-w-none whitespace-pre-wrap text-foreground leading-relaxed">
              {blog.content}
            </div>
          </article>
        )}
      </div>
    </Layout>
  );
};

export default BlogDetail;