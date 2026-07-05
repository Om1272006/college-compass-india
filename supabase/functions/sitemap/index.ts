import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET",
  "Content-Type": "application/xml; charset=utf-8",
};

const SITE_URL = "https://aarambhveda.com";

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const type = url.searchParams.get("type") || "index";

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    if (type === "index") {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>${SITE_URL}/api/sitemap?type=pages</loc></sitemap>
  <sitemap><loc>${SITE_URL}/api/sitemap?type=colleges</loc></sitemap>
  <sitemap><loc>${SITE_URL}/api/sitemap?type=exams</loc></sitemap>
  <sitemap><loc>${SITE_URL}/api/sitemap?type=courses</loc></sitemap>
  <sitemap><loc>${SITE_URL}/api/sitemap?type=blogs</loc></sitemap>
</sitemapindex>`;
      return new Response(xml, { headers: corsHeaders });
    }

    if (type === "pages") {
      const pages = [
        { loc: "/", priority: "1.0", changefreq: "daily" },
        { loc: "/colleges", priority: "0.9", changefreq: "daily" },
        { loc: "/courses", priority: "0.9", changefreq: "weekly" },
        { loc: "/exams", priority: "0.9", changefreq: "weekly" },
        { loc: "/top-colleges", priority: "0.8", changefreq: "weekly" },
        { loc: "/compare", priority: "0.7", changefreq: "weekly" },
        { loc: "/about", priority: "0.6", changefreq: "monthly" },
        { loc: "/contact", priority: "0.5", changefreq: "monthly" },
        { loc: "/editorial-policy", priority: "0.4", changefreq: "yearly" },
        { loc: "/fact-checking-policy", priority: "0.4", changefreq: "yearly" },
        { loc: "/content-update-policy", priority: "0.4", changefreq: "yearly" },
        { loc: "/privacy", priority: "0.3", changefreq: "yearly" },
        { loc: "/terms", priority: "0.3", changefreq: "yearly" },
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url>
    <loc>${SITE_URL}${p.loc}</loc>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`).join("\n")}
</urlset>`;
      return new Response(xml, { headers: corsHeaders });
    }

    if (type === "colleges") {
      const { data: colleges } = await supabase
        .from("colleges")
        .select("id, slug, updated_at")
        .is("deleted_at", null)
        .eq("publish_status", "published")
        .order("id");

      const urls = (colleges || [])
        .filter((c) => c.slug && !/^\d+$/.test(c.slug) && !/-\d+$/.test(c.slug))
        .map(c => `  <url>
    <loc>${SITE_URL}/college/${c.slug}</loc>
    <lastmod>${new Date(c.updated_at).toISOString().split("T")[0]}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`).join("\n");

      return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`, { headers: corsHeaders });
    }

    if (type === "exams") {
      const { data: exams } = await supabase
        .from("exams")
        .select("id, slug, updated_at")
        .eq("status", "active")
        .order("id");

      const urls = (exams || []).map(e => `  <url>
    <loc>${SITE_URL}/exams/${e.slug || e.id}</loc>
    <lastmod>${new Date(e.updated_at).toISOString().split("T")[0]}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`).join("\n");

      return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`, { headers: corsHeaders });
    }

    if (type === "courses") {
      const { data: courses } = await supabase
        .from("courses")
        .select("id, slug, updated_at")
        .eq("status", "active")
        .order("id");

      const urls = (courses || []).map(c => `  <url>
    <loc>${SITE_URL}/courses/${c.slug || c.id}</loc>
    <lastmod>${new Date(c.updated_at).toISOString().split("T")[0]}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`).join("\n");

      return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`, { headers: corsHeaders });
    }

    if (type === "blogs") {
      const { data: blogs } = await supabase
        .from("blogs")
        .select("id, slug, updated_at")
        .eq("status", "published")
        .order("id");

      const urls = (blogs || []).map(b => `  <url>
    <loc>${SITE_URL}/blog/${b.slug || b.id}</loc>
    <lastmod>${new Date(b.updated_at).toISOString().split("T")[0]}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>`).join("\n");

      return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`, { headers: corsHeaders });
    }

    return new Response("Not found", { status: 404 });
  } catch (error) {
    return new Response(`Error: ${error.message}`, { status: 500 });
  }
});
