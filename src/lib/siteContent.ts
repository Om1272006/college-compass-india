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
  | "cta.description"
  | "about.title"
  | "about.description"
  | "about.cta_title"
  | "about.cta_description"
  | "contact.title"
  | "contact.description"
  | "colleges_page.title"
  | "colleges_page.description"
  | "compare_page.title"
  | "compare_page.description"
  | "exams_page.title"
  | "exams_page.description"
  | "blogs_page.title"
  | "blogs_page.description"
  | "courses_page.title"
  | "courses_page.description"
  | "top_colleges_page.title"
  | "top_colleges_page.description";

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

  // ===== About Page =====
  { key: "about.title", section: "About Page", label: "Hero Heading", field: "title", supportsHighlight: true,
    defaultValue: "India's College Discovery & **Admission Platform**" },
  { key: "about.description", section: "About Page", label: "Hero Subheading", field: "description", multiline: true,
    defaultValue: "Aarambh Veda is India's leading education consultancy platform, founded by Vaibhav Dubey from Mirzapur, Uttar Pradesh — dedicated to helping students discover, compare, and choose the perfect college for their future." },
  { key: "about.cta_title", section: "About Page", label: "Bottom CTA Heading", field: "title",
    defaultValue: "Ready to Start Your Journey?" },
  { key: "about.cta_description", section: "About Page", label: "Bottom CTA Subheading", field: "description", multiline: true,
    defaultValue: "Get in touch with our expert counselors for free guidance on your college admission." },

  // ===== Contact Page =====
  { key: "contact.title", section: "Contact Page", label: "Heading", field: "title",
    defaultValue: "Contact Us" },
  { key: "contact.description", section: "Contact Page", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Get in touch with our team for any queries or assistance." },

  // ===== Colleges Listing Page =====
  { key: "colleges_page.title", section: "Colleges Listing Page", label: "Heading", field: "title",
    defaultValue: "All Colleges in India" },
  { key: "colleges_page.description", section: "Colleges Listing Page", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Explore top-ranked colleges across India with verified fees, placements and reviews." },

  // ===== Compare Page =====
  { key: "compare_page.title", section: "Compare Page", label: "Heading", field: "title",
    defaultValue: "Compare Colleges" },
  { key: "compare_page.description", section: "Compare Page", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Compare up to 4 colleges side by side to make an informed decision" },

  // ===== Exams Page =====
  { key: "exams_page.title", section: "Exams Page", label: "Heading", field: "title",
    defaultValue: "Entrance Exams" },
  { key: "exams_page.description", section: "Exams Page", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Explore all major entrance exams for college admissions in India." },

  // ===== Blogs Page =====
  { key: "blogs_page.title", section: "Blogs Page", label: "Heading", field: "title",
    defaultValue: "Blog" },
  { key: "blogs_page.description", section: "Blogs Page", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Latest articles on admissions, exams, careers and education." },

  // ===== Courses Page =====
  { key: "courses_page.title", section: "Courses Page", label: "Heading", field: "title", supportsHighlight: true,
    defaultValue: "Find Your Perfect **Course**" },
  { key: "courses_page.description", section: "Courses Page", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Discover a wide range of undergraduate, postgraduate, and professional programs across India's top institutions." },

  // ===== Top Colleges Page =====
  { key: "top_colleges_page.title", section: "Top Colleges Page", label: "Heading", field: "title", supportsHighlight: true,
    defaultValue: "Top Colleges in **India**" },
  { key: "top_colleges_page.description", section: "Top Colleges Page", label: "Subheading", field: "description", multiline: true,
    defaultValue: "Explore top-ranked educational institutions across India, based on academic excellence, placements, infrastructure, and student satisfaction." },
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

// Per-field style overrides. Font sizes are stored as px numbers so admins
// can pick a size independent of the responsive tailwind classes on the
// consumer. Colors are stored as CSS color strings (hex or hsl).
export interface FieldStyle {
  color?: string;          // overrides body text colour
  size?: number;           // overrides font-size (in px)
  highlightColor?: string; // overrides colour of **highlighted** span
}

export const SITE_CONTENT_STYLES_KEY = "__styles";
