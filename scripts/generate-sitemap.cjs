// Sitemap generation script for Aarambh Veda
// Run with: node scripts/generate-sitemap.cjs
// Outputs to public/sitemap.xml

const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://www.aarambhveda.com';

// Public routes from App.tsx
const publicRoutes = [
  { path: '/', changefreq: 'daily', priority: 1.0 },
  { path: '/colleges', changefreq: 'daily', priority: 0.9 },
  { path: '/top-colleges', changefreq: 'weekly', priority: 0.8 },
  { path: '/compare', changefreq: 'weekly', priority: 0.8 },
  { path: '/courses', changefreq: 'weekly', priority: 0.7 },
  { path: '/exams', changefreq: 'daily', priority: 0.8 },
  { path: '/about', changefreq: 'monthly', priority: 0.6 },
  { path: '/blog', changefreq: 'daily', priority: 0.7 },
  { path: '/contact', changefreq: 'monthly', priority: 0.5 },
  { path: '/privacy', changefreq: 'yearly', priority: 0.3 },
  { path: '/terms', changefreq: 'yearly', priority: 0.3 },
  { path: '/editorial-policy', changefreq: 'yearly', priority: 0.3 },
  { path: '/fact-checking-policy', changefreq: 'yearly', priority: 0.3 },
  { path: '/content-update-policy', changefreq: 'yearly', priority: 0.3 },
];

// Static category routes (from categories table)
const categoryRoutes = [
  '/colleges/engineering',
  '/colleges/management',
  '/colleges/medical',
  '/colleges/law',
  '/colleges/design',
  '/colleges/arts',
  '/colleges/commerce',
  '/colleges/science',
  '/colleges/pharmacy',
  '/colleges/architecture',
].map(p => ({ path: p, changefreq: 'weekly', priority: 0.7 }));

function generateSitemap() {
  const today = new Date().toISOString().split('T')[0];

  let sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
  sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n';
  sitemap += '        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';

  for (const route of publicRoutes) {
    sitemap += '  <url>\n';
    sitemap += `    <loc>${BASE_URL}${route.path}</loc>\n`;
    sitemap += `    <lastmod>${today}</lastmod>\n`;
    sitemap += `    <changefreq>${route.changefreq}</changefreq>\n`;
    sitemap += `    <priority>${route.priority}</priority>\n`;
    sitemap += `    <xhtml:link rel="alternate" hreflang="en" href="${BASE_URL}${route.path}" />\n`;
    sitemap += `    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE_URL}${route.path}" />\n`;
    sitemap += '  </url>\n';
  }

  for (const route of categoryRoutes) {
    sitemap += '  <url>\n';
    sitemap += `    <loc>${BASE_URL}${route.path}</loc>\n`;
    sitemap += `    <lastmod>${today}</lastmod>\n`;
    sitemap += `    <changefreq>${route.changefreq}</changefreq>\n`;
    sitemap += `    <priority>${route.priority}</priority>\n`;
    sitemap += '  </url>\n';
  }

  sitemap += '</urlset>';

  const outputPath = path.join(__dirname, '../public/sitemap.xml');
  fs.writeFileSync(outputPath, sitemap);
  console.log(`Sitemap generated at ${outputPath}`);
  console.log(`Total URLs: ${publicRoutes.length + categoryRoutes.length}`);
}

generateSitemap();