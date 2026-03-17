import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { getBreadcrumbSchema } from "@/components/seo/schemas";
import { Shield, CheckCircle, Users, BookOpen, RefreshCw } from "lucide-react";

export default function EditorialPolicy() {
  return (
    <Layout>
      <SEOHead
        title="Editorial Policy – Aarambh Veda"
        description="Learn about Aarambh Veda's editorial standards, data verification process, and commitment to providing accurate college and education information."
        canonical="/editorial-policy"
        jsonLd={getBreadcrumbSchema([
          { name: "Home", url: "/" },
          { name: "Editorial Policy", url: "/editorial-policy" },
        ])}
      />

      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Shield className="w-8 h-8 text-primary" />
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">Editorial Policy</h1>
          </div>
          <p className="text-muted-foreground">Last updated: March 2026</p>
        </div>

        <div className="prose prose-lg max-w-none text-muted-foreground space-y-8">
          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <CheckCircle className="w-6 h-6 text-primary" /> Our Commitment
            </h2>
            <p>
              Aarambh Veda is committed to providing accurate, unbiased, and up-to-date information about colleges, courses, and entrance exams in India. As an education discovery platform serving millions of students, we hold ourselves to the highest editorial standards.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-primary" /> Data Sources
            </h2>
            <p>All college and exam data on Aarambh Veda is sourced from:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Official college websites</strong> and prospectuses</li>
              <li><strong>Government bodies</strong>: UGC, AICTE, NAAC, NBA, NIRF</li>
              <li><strong>Official exam authorities</strong>: NTA, IITs, IIMs, Consortium of NLUs</li>
              <li><strong>Public records</strong> and RTI data</li>
              <li><strong>Verified student testimonials</strong> and alumni feedback</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <Users className="w-6 h-6 text-primary" /> Editorial Team
            </h2>
            <p>
              Our content is created and reviewed by a team of education researchers, former admission counselors, and subject matter experts. Each piece of content goes through a multi-step review process:
            </p>
            <ol className="list-decimal pl-6 space-y-2">
              <li><strong>Research</strong>: Data collection from official and verified sources</li>
              <li><strong>Writing</strong>: Content creation by experienced education writers</li>
              <li><strong>Fact-checking</strong>: Verification against official records and databases</li>
              <li><strong>Expert review</strong>: Final review by domain experts</li>
              <li><strong>Publication</strong>: Only approved content goes live</li>
            </ol>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <RefreshCw className="w-6 h-6 text-primary" /> Independence & Integrity
            </h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>We do <strong>not accept paid rankings</strong> or sponsored college listings</li>
              <li>College ratings are based on objective metrics including NIRF rankings, NAAC grades, placement data, and student reviews</li>
              <li>Sponsored content (if any) is always clearly marked</li>
              <li>Our editorial team operates independently from any commercial partnerships</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground">Corrections & Feedback</h2>
            <p>
              If you find any inaccuracy in our content, please report it to{" "}
              <a href="mailto:info@aarambhveda.com" className="text-primary hover:underline">info@aarambhveda.com</a>.
              We investigate all reports and publish corrections promptly.
            </p>
          </section>
        </div>
      </div>
    </Layout>
  );
}
