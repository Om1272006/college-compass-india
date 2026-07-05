export interface CollegeUrlSource {
  id?: number;
  slug?: string | null;
  name?: string | null;
  city?: string | null;
  state?: string | null;
}

export function slugifyCollegePart(value?: string | null) {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getCollegeSlug(college: CollegeUrlSource) {
  if (college.slug && !/^\d+$/.test(college.slug) && !/-\d+$/.test(college.slug)) {
    return college.slug;
  }

  const generated = [college.name, college.city, college.state]
    .map(slugifyCollegePart)
    .filter(Boolean)
    .join("-");

  return generated || String(college.id || "");
}

export function getCollegePath(college: CollegeUrlSource) {
  return `/college/${getCollegeSlug(college)}`;
}