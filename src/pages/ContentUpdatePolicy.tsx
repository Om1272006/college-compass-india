import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { getBreadcrumbSchema } from "@/components/seo/schemas";
import { RefreshCw, Calendar, Bell, Clock } from "lucide-react";

export default function ContentUpdatePolicy() {
  return (
    <Layout>
      <SEOHead
        title="Content Update Policy – Aarambh Veda"
        description="Learn how and when Aarambh Veda updates college data, exam schedules, fees, placements, and other education information."
        canonical="/content-update-policy"
        jsonLd={getBreadcrumbSchema([
          { name: "Home", url: "/" },
          { name: "Content Update Policy", url: "/content-update-policy" },
        ])}
      />

      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <RefreshCw className="w-8 h-8 text-primary" />
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">Content Update Policy</h1>
          </div>
          <p className="text-muted-foreground">Last updated: March 2026</p>
        </div>

        <div className="prose prose-lg max-w-none text-muted-foreground space-y-8">
          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <Calendar className="w-6 h-6 text-primary" /> Update Schedule
            </h2>
            <p>We follow a structured update schedule to ensure all information remains current:</p>
            <div className="bg-card rounded-xl border border-border p-6 not-prose">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Real-time Updates</h3>
                    <p className="text-sm text-muted-foreground">Exam dates, registration deadlines, admit card releases, and results</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Monthly Updates</h3>
                    <p className="text-sm text-muted-foreground">College fees, admission processes, cutoff scores, and placement statistics</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <RefreshCw className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Annual Comprehensive Review</h3>
                    <p className="text-sm text-muted-foreground">Complete audit of all college profiles, rankings (NIRF, NAAC), and program information</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
              <Bell className="w-6 h-6 text-primary" /> What Triggers an Update
            </h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>New NIRF rankings or NAAC accreditation results</li>
              <li>Official fee revisions by institutions</li>
              <li>Changes in admission processes or exam patterns</li>
              <li>New placement data released by colleges</li>
              <li>Government policy changes affecting education (NEP updates, new regulations)</li>
              <li>User-reported corrections (after verification)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground">Data Freshness Indicators</h2>
            <p>
              Each college profile and exam page shows the date of last update. We prioritize freshness for time-sensitive data like exam schedules and cutoff scores over static information like college history.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground">Contribute to Accuracy</h2>
            <p>
              If you notice outdated information, email{" "}
              <a href="mailto:info@aarambhveda.com" className="text-primary hover:underline">info@aarambhveda.com</a>{" "}
              with details and we'll verify and update within 48 hours.
            </p>
          </section>
        </div>
      </div>
    </Layout>
  );
}
