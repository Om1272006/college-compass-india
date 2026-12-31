import { Link } from "react-router-dom";
import {
  Cpu, Briefcase, Stethoscope, Scale, Palette, BookOpen,
  TrendingUp, Atom, Pill, Building
} from "lucide-react";
import { useSiteContent } from "@/hooks/useSiteContent";
import { SiteText } from "@/components/common/SiteText";
import { useCategories } from "@/hooks/useCategories";
import type { LucideIcon } from "lucide-react";

const iconMap: Record<string, LucideIcon> = {
  Cpu, Briefcase, Stethoscope, Scale, Palette, BookOpen,
  TrendingUp, Atom, Pill, Building,
};

export function CategorySection() {
  const { get } = useSiteContent();
  const { data: categories } = useCategories();

  return (
    <section className="py-16 bg-background">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            <SiteText contentKey="category.title" highlight />
          </h2>
          <SiteText
            contentKey="category.description"
            as="p"
            className="text-muted-foreground max-w-2xl mx-auto"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {(categories || []).map((category) => {
            const Icon = iconMap[category.icon || "Cpu"] || Cpu;
            return (
              <Link
                key={category.slug}
                to={`/colleges/${category.slug}`}
                className="group bg-card rounded-xl p-5 border border-border card-hover text-center"
              >
                <div className={`w-14 h-14 ${category.color || "bg-blue-500"} rounded-xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform`}>
                  <Icon className="w-7 h-7 text-white" />
                </div>
                <h3 className="font-semibold text-foreground mb-1 text-sm">{category.name}</h3>
                <p className="text-xs text-muted-foreground">
                  {category.college_count ? `${category.college_count}+ Colleges` : "Colleges"}
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
