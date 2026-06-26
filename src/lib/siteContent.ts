// Editable site content keys and their default values.
// Use **text** to mark the highlighted (orange/gradient) span inside titles.

export type SiteContentKey =
  | "hero.title"
  | "hero.description"
  | "category.title"
  | "category.description"
  | "top_colleges.title"
  | "top_colleges.description"
  | "compare.title"
  | "compare.description"
  | "exams.title"
  | "exams.description"
  | "testimonials.title"
  | "testimonials.description"
  | "cta.title"
  | "cta.description";

export interface SiteContentField {
  key: SiteContentKey;
  section: string;
  label: string;
  field: "title" | "description";
  defaultValue: string;
  supportsHighlight?: boolean;
  multiline?: boolean;
}

export const SITE_CONTENT_FIELDS: SiteContentField[] = [
  { key: "hero.title", section: "Hero (Homepage Banner)", label: "Heading", field: "title", supportsHighlight: true,
    defaultValue: "India's **College Discovery** & Admission Platform" },
  { key: "hero.description", section: "Hero (Homepage Banner)", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Discover 15,000+ colleges across India. Compare courses, fees, placements, and make informed decisions for your future." },

  { key: "category.title", section: "Explore by Category", label: "Heading", field: "title", supportsHighlight: true,
    defaultValue: "Explore Colleges by **Category**" },
  { key: "category.description", section: "Explore by Category", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Browse through various streams and find the best colleges that match your interests and career goals" },

  { key: "top_colleges.title", section: "Top Colleges", label: "Heading", field: "title", supportsHighlight: true,
    defaultValue: "Top Colleges in **India**" },
  { key: "top_colleges.description", section: "Top Colleges", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Handpicked institutions ranked by academics, placements, and infrastructure" },

  { key: "compare.title", section: "Compare Tool", label: "Heading", field: "title", supportsHighlight: true,
    defaultValue: "Compare Colleges **Side by Side**" },
  { key: "compare.description", section: "Compare Tool", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Make informed decisions by comparing multiple colleges across various parameters. Our comprehensive comparison tool helps you evaluate fees, placements, infrastructure, and more - all in one place." },

  { key: "exams.title", section: "Entrance Exams", label: "Heading", field: "title", supportsHighlight: true,
    defaultValue: "Upcoming **Entrance Exams**" },
  { key: "exams.description", section: "Entrance Exams", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Stay updated with important exam dates and registration deadlines" },

  { key: "testimonials.title", section: "Testimonials", label: "Heading", field: "title", supportsHighlight: true,
    defaultValue: "What Students **Say About Us**" },
  { key: "testimonials.description", section: "Testimonials", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Join thousands of students who found their dream college with our guidance" },

  { key: "cta.title", section: "Counselling CTA", label: "Heading", field: "title",
    defaultValue: "Need Help Choosing the Right College?" },
  { key: "cta.description", section: "Counselling CTA", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Get free counselling from our expert advisors. We'll help you find the perfect college based on your preferences, budget, and career goals." },
];

export const SITE_CONTENT_DEFAULTS: Record<SiteContentKey, string> = SITE_CONTENT_FIELDS.reduce(
  (acc, f) => {
    acc[f.key] = f.defaultValue;
    return acc;
  },
  {} as Record<SiteContentKey, string>
);

// The single row in `seo_settings` we use as a JSON store for editable content.
export const SITE_CONTENT_PAGE_PATH = "__site_content__";

// Render a string that may contain **highlighted** spans.
import { Fragment, type ReactNode } from "react";

export function renderRichText(
  text: string | undefined | null,
  highlightClassName = "text-gradient"
): ReactNode {
  if (!text) return null;
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className={highlightClassName}>
        {part}
      </span>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    )
  );
}