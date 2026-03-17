import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { getBreadcrumbSchema } from "@/components/seo/schemas";
import { Search, Database, AlertTriangle, CheckCircle2, FileCheck } from "lucide-react";

export default function FactCheckingPolicy() {
  return (
    <Layout>
      <SEOHead
        title="Fact-Checking Policy – Aarambh Veda"
        description="Understand how Aarambh Veda verifies college data, exam details, and education information to ensure accuracy and reliability."
        canonical="/fact-checking-policy"
        jsonLd={getBreadcrumbSchema([
          { name: "Home", url: "/" },
          { name: "Fact-Checking Policy", url: "/fact-checking-policy" },
        ])}
      />

      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <FileCheck className="w-8 h-8 text-primary" />
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">Fact-Checking Policy</h1>
          </div>
          <p className="text-muted-foreground">Last updated: March 2026</p>
        </div>

        <div className="prose prose-lg max-w-none text-muted-foreground space-y-8">
          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <Search className="w-6 h-6 text-primary" /> Verification Process
            </h2>
            <p>Every data point published on Aarambh Veda undergoes rigorous fact-checking:</p>
            <ol className="list-decimal pl-6 space-y-2">
              <li><strong>Source verification</strong>: All claims are traced to their original source</li>
              <li><strong>Cross-referencing</strong>: Data is verified against at least two independent sources</li>
              <li><strong>Official confirmation</strong>: Key statistics (fees, placements, cutoffs) are confirmed from official college communications</li>
              <li><strong>Temporal validation</strong>: We ensure data corresponds to the correct academic year</li>
            </ol>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <Database className="w-6 h-6 text-primary" /> Trusted Data Sources
            </h2>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>NIRF Rankings</strong> (National Institutional Ranking Framework) — Ministry of Education</li>
              <li><strong>NAAC</strong> (National Assessment and Accreditation Council) grades and reports</li>
              <li><strong>UGC</strong> (University Grants Commission) recognized institutions list</li>
              <li><strong>AICTE</strong> (All India Council for Technical Education) approved colleges</li>
              <li><strong>NBA</strong> (National Board of Accreditation) accredited programs</li>
              <li><strong>NTA</strong> (National Testing Agency) official exam data</li>
              <li>Official college prospectuses and annual reports</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <AlertTriangle className="w-6 h-6 text-primary" /> Handling Discrepancies
            </h2>
            <p>When we encounter conflicting data from different sources:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Official government and institutional sources are given highest priority</li>
              <li>We clearly note when data is self-reported by colleges vs independently verified</li>
              <li>If verification is not possible, we indicate the data as "unverified" or omit it</li>
              <li>Outdated data is flagged and updated during our regular review cycles</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-primary" /> Corrections
            </h2>
            <p>
              We take data accuracy seriously. If an error is identified:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>The correction is published within 24–48 hours</li>
              <li>Significant corrections are noted with an update notice</li>
              <li>The original erroneous data is logged for transparency</li>
            </ul>
            <p className="mt-4">
              Report inaccuracies to{" "}
              <a href="mailto:info@aarambhveda.com" className="text-primary hover:underline">info@aarambhveda.com</a>{" "}
              with the page URL and correct information. We value community contributions to data accuracy.
            </p>
          </section>
        </div>
      </div>
    </Layout>
  );
}
