const SITE_URL = "https://aarambhveda.com";

function getCollegeSchemaPath(college: { id: number; slug?: string | null; name: string; city?: string | null; state?: string | null }) {
  const cleanSlug = college.slug && !/^\d+$/.test(college.slug) && !/-\d+$/.test(college.slug) ? college.slug : "";
  if (cleanSlug) return `/college/${cleanSlug}`;

  const generated = [college.name, college.city, college.state]
    .map((part) => (part || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""))
    .filter(Boolean)
    .join("-");

  return `/college/${generated || college.id}`;
}

export function getOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "Aarambh Veda",
    url: SITE_URL,
    logo: `${SITE_URL}/favicon.png`,
    description: "India's leading college discovery & admission guidance platform. Compare 15,000+ colleges, courses, fees, and placements.",
    foundingDate: "2024",
    founder: {
      "@type": "Person",
      name: "Vaibhav Dubey",
      jobTitle: "Founder & CEO",
      address: { "@type": "PostalAddress", addressLocality: "Mirzapur", addressRegion: "Uttar Pradesh", addressCountry: "IN" },
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: "Mirzapur",
      addressRegion: "Uttar Pradesh",
      addressCountry: "IN",
    },
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+91-9643689903",
      contactType: "customer support",
      email: "info@aarambhveda.com",
    },
    sameAs: [],
  };
}

export function getBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.url}`,
    })),
  };
}

export function getCollegeSchema(college: {
  name: string;
  description?: string | null;
  city?: string | null;
  state?: string | null;
  established?: number | null;
  rating?: number | null;
  image_url?: string | null;
  id: number;
  slug?: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollegeOrUniversity",
    name: college.name,
    description: college.description || `${college.name} - Top college in India`,
    address: {
      "@type": "PostalAddress",
      addressLocality: college.city || "India",
      addressRegion: college.state || "",
      addressCountry: "IN",
    },
    ...(college.established && { foundingDate: college.established.toString() }),
    ...(college.rating && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: college.rating,
        bestRating: 5,
        worstRating: 1,
      },
    }),
    ...(college.image_url && { image: college.image_url }),
    url: `${SITE_URL}${getCollegeSchemaPath(college)}`,
  };
}

export function getFAQSchema(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.a,
      },
    })),
  };
}

export function getWebPageSchema(name: string, description: string, url: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name,
    description,
    url: `${SITE_URL}${url}`,
    isPartOf: { "@type": "WebSite", name: "Aarambh Veda", url: SITE_URL },
  };
}
