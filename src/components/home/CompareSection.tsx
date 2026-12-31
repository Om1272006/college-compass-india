import { Link } from "react-router-dom";
import { ArrowRight, GitCompare, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSiteContent } from "@/hooks/useSiteContent";
import { SiteText } from "@/components/common/SiteText";
import { useTopColleges } from "@/hooks/useColleges";
import { formatCurrency } from "@/utils/formatCurrency";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, MapPin, Building2 } from "lucide-react";

const features = [
  "Compare up to 4 colleges side by side",
  "Detailed fee structure comparison",
  "Placement statistics comparison",
  "Infrastructure & facilities",
  "Course curriculum differences",
  "Admission process timeline",
];

export function CompareSection() {
  const { get } = useSiteContent();
  const { data: topColleges, isLoading } = useTopColleges(2);

  return (
    <section className="py-16 bg-background">
      <div className="container mx-auto px-4">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Content */}
          <div>
            <div className="inline-flex items-center gap-2 bg-secondary px-4 py-1.5 rounded-full text-sm font-medium text-secondary-foreground mb-4">
              <GitCompare className="w-4 h-4" />
              College Comparison Tool
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              <SiteText contentKey="compare.title" highlight />
            </h2>
            <SiteText
              contentKey="compare.description"
              as="p"
              className="text-muted-foreground mb-6"
            />

            <ul className="space-y-3 mb-8">
              {features.map((feature) => (
                <li key={feature} className="flex items-center gap-3 text-foreground">
                  <CheckCircle className="w-5 h-5 text-success flex-shrink-0" />
                  {feature}
                </li>
              ))}
            </ul>

            <Link to="/compare">
              <Button size="lg" className="gap-2 shadow-orange">
                Start Comparing <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>

          {/* Visual */}
          <div className="relative">
            <div className="bg-card rounded-2xl border border-border p-6 shadow-lg">
              {/* Mini comparison preview */}
              <div className="grid grid-cols-2 gap-4">
                {isLoading ? (
                  <>
                    <div className="bg-secondary/50 rounded-xl p-4 text-center">
                      <Skeleton className="w-16 h-16 rounded-full mx-auto mb-3" />
                      <Skeleton className="h-4 w-3/4 mx-auto mb-1" />
                      <Skeleton className="h-3 w-1/2 mx-auto" />
                    </div>
                    <div className="bg-secondary/50 rounded-xl p-4 text-center">
                      <Skeleton className="w-16 h-16 rounded-full mx-auto mb-3" />
                      <Skeleton className="h-4 w-3/4 mx-auto mb-1" />
                      <Skeleton className="h-3 w-1/2 mx-auto" />
                    </div>
                  </>
                ) : topColleges && topColleges.length >= 2 ? (
                  <>
                    <div className="bg-secondary/50 rounded-xl p-4 text-center">
                      <div className="w-16 h-16 bg-primary/20 rounded-full mx-auto mb-3 flex items-center justify-center">
                        <Building2 className="w-8 h-8 text-primary" />
                      </div>
                      <h4 className="font-semibold text-sm line-clamp-1">{topColleges[0].name}</h4>
                      <p className="text-xs text-muted-foreground">
                        {topColleges[0].city}{topColleges[0].state ? `, ${topColleges[0].state}` : ""}
                      </p>
                    </div>
                    <div className="bg-secondary/50 rounded-xl p-4 text-center">
                      <div className="w-16 h-16 bg-accent/20 rounded-full mx-auto mb-3 flex items-center justify-center">
                        <Building2 className="w-8 h-8 text-accent-foreground" />
                      </div>
                      <h4 className="font-semibold text-sm line-clamp-1">{topColleges[1].name}</h4>
                      <p className="text-xs text-muted-foreground">
                        {topColleges[1].city}{topColleges[1].state ? `, ${topColleges[1].state}` : ""}
                      </p>
                    </div>
                  </>
                ) : topColleges && topColleges.length === 1 ? (
                  <>
                    <div className="bg-secondary/50 rounded-xl p-4 text-center">
                      <div className="w-16 h-16 bg-primary/20 rounded-full mx-auto mb-3 flex items-center justify-center">
                        <Building2 className="w-8 h-8 text-primary" />
                      </div>
                      <h4 className="font-semibold text-sm line-clamp-1">{topColleges[0].name}</h4>
                      <p className="text-xs text-muted-foreground">
                        {topColleges[0].city}{topColleges[0].state ? `, ${topColleges[0].state}` : ""}
                      </p>
                    </div>
                    <div className="bg-secondary/50 rounded-xl p-4 text-center text-muted-foreground">
                      <p className="text-sm">Add more colleges to compare</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-secondary/50 rounded-xl p-4 text-center text-muted-foreground">
                      <p className="text-sm">No colleges available</p>
                    </div>
                    <div className="bg-secondary/50 rounded-xl p-4 text-center text-muted-foreground">
                      <p className="text-sm">No colleges available</p>
                    </div>
                  </>
                )}
              </div>

              {(!isLoading && topColleges && topColleges.length >= 2) && (
                <div className="mt-6 space-y-3">
                  <div className="grid grid-cols-2 gap-4 p-3 bg-secondary/30 rounded-lg text-center">
                    <span className="font-semibold text-sm">
                      {topColleges[0].avg_package ? formatCurrency(topColleges[0].avg_package) : "—"}
                    </span>
                    <span className="font-semibold text-sm">
                      {topColleges[1].avg_package ? formatCurrency(topColleges[1].avg_package) : "—"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 p-3 bg-secondary/30 rounded-lg text-center">
                    <span className="font-semibold text-sm">
                      {topColleges[0].rating ? `${topColleges[0].rating} ⭐` : "—"}
                    </span>
                    <span className="font-semibold text-sm">
                      {topColleges[1].rating ? `${topColleges[1].rating} ⭐` : "—"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 p-3 bg-secondary/30 rounded-lg text-center">
                    <span className="font-semibold text-sm">
                      {topColleges[0].avg_fees ? `${formatCurrency(topColleges[0].avg_fees)}/yr` : "—"}
                    </span>
                    <span className="font-semibold text-sm">
                      {topColleges[1].avg_fees ? `${formatCurrency(topColleges[1].avg_fees)}/yr` : "—"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Decorative elements */}
            <div className="absolute -z-10 -top-4 -right-4 w-full h-full bg-primary/10 rounded-2xl" />
          </div>
        </div>
      </div>
    </section>
  );
}