import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { getOrganizationSchema, getBreadcrumbSchema } from "@/components/seo/schemas";
import { HeroSection } from "@/components/home/HeroSection";
import { CategorySection } from "@/components/home/CategorySection";
import { TopCollegesSection } from "@/components/home/TopCollegesSection";
import { CompareSection } from "@/components/home/CompareSection";
import { ExamsSection } from "@/components/home/ExamsSection";
import { TestimonialsSection } from "@/components/home/TestimonialsSection";
import { CTASection } from "@/components/home/CTASection";

const Index = () => {
  return (
    <Layout>
      <SEOHead
        title="Best Colleges in India 2026 – Compare Fees, Placements | Aarambh Veda"
        description="Find & compare 15,000+ colleges across India. Check fees, placements, rankings, courses and get free admission guidance at Aarambh Veda."
        canonical="/"
        jsonLd={[getOrganizationSchema(), getBreadcrumbSchema([{ name: "Home", url: "/" }])]}
      />
      <HeroSection />
      <CategorySection />
      <TopCollegesSection />
      <CompareSection />
      <ExamsSection />
      <TestimonialsSection />
      <CTASection />
    </Layout>
  );
};

export default Index;
