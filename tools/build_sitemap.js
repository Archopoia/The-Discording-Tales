/**
 * Writes sitemap.xml at repo root for GitHub Pages, and robots.txt from robots.template.txt.
 * - Landing, full site, crawlable /site/<tab>/ gates, privacy, impressum.
 * - Hash-only SPA fragments are not separate sitemap URLs.
 *
 * Public URL prefix: tools/site-public-url.js (SITE_PUBLIC_URL env override).
 *
 * Run: node tools/build_sitemap.js
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getSitePublicBase } from './site-public-url.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outPath = path.join(root, 'sitemap.xml');
const robotsTemplatePath = path.join(root, 'robots.template.txt');
const robotsOutPath = path.join(root, 'robots.txt');

const BASE = getSitePublicBase();
const HOME = `${BASE}/`;
const SITE_FR = `${BASE}/site/?lang=fr`;

/** @type {{ loc: string; title: string }[]} */
const IMAGES = [
  {
    loc: `${BASE}/assets/og-tdt-1200x630.jpg`,
    title: 'The Discording Tales - weird ethno-science-fantasy Action RPG',
  },
  {
    loc: `${BASE}/assets/og/tdt-brand-square-600.jpg`,
    title: 'The Discording Tales - brand image (square)',
  },
  {
    loc: `${BASE}/assets/og/og-tdt-600x315.jpg`,
    title: 'The Discording Tales - share preview (600x315)',
  },
  {
    loc: `${BASE}/assets/icons/android-chrome-512x512.png`,
    title: 'The Discording Tales - site symbol icon',
  },
  {
    loc: `${BASE}/favicon.ico`,
    title: 'The Discording Tales - favicon',
  },
];

function escXml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildXml() {
  const lastmod = new Date().toISOString().slice(0, 10);
  const imageBlocks = IMAGES.map(
    (img) => `    <image:image>
      <image:loc>${escXml(img.loc)}</image:loc>
      <image:title>${escXml(img.title)}</image:title>
    </image:image>`,
  ).join('\n');

  const pages = [
    { path: '/site/', priority: '0.95', changefreq: 'weekly', langs: ['en', 'fr'], frQuery: true },
    { path: '/privacy/', priority: '0.3', changefreq: 'yearly', langs: ['en', 'fr', 'de'] },
    { path: '/impressum/', priority: '0.3', changefreq: 'yearly', langs: ['en', 'fr', 'de'] },
  ];

  const tabManifestPath = path.join(root, 'site', 'tab-routes.manifest.json');
  if (fs.existsSync(tabManifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(tabManifestPath, 'utf8'));
    if (Array.isArray(manifest.paths)) {
      for (const p of manifest.paths) {
        pages.push({ path: p, priority: '0.8', changefreq: 'weekly', langs: ['en'] });
      }
    }
  }

  const pageBlocks = pages
    .map((page) => {
      const loc = `${BASE}${page.path}`;
      const langs = page.langs || ['en'];
      const alternates = langs
        .map((lang) => {
          if (lang === 'en') return `    <xhtml:link rel="alternate" hreflang="${lang}" href="${loc}"/>`;
          if (page.frQuery && lang === 'fr') {
            return `    <xhtml:link rel="alternate" hreflang="fr" href="${SITE_FR}"/>`;
          }
          return `    <xhtml:link rel="alternate" hreflang="${lang}" href="${loc}?lang=${lang}"/>`;
        })
        .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${loc}"/>`)
        .join('\n');
      return `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${page.changefreq || 'yearly'}</changefreq>
    <priority>${page.priority}</priority>
${alternates}
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${HOME}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${HOME}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${HOME}"/>
${imageBlocks}
  </url>
${pageBlocks}
</urlset>
`;
}

fs.writeFileSync(outPath, buildXml(), 'utf8');
console.log('Wrote sitemap.xml with lastmod', new Date().toISOString().slice(0, 10));
console.log('GSC: submit only "sitemap.xml" (no trailing slash) on your URL-prefix property');

if (fs.existsSync(robotsTemplatePath)) {
  const robotsBody = fs.readFileSync(robotsTemplatePath, 'utf8').replaceAll('{{SITE_PUBLIC_BASE}}', BASE);
  fs.writeFileSync(robotsOutPath, robotsBody, 'utf8');
  console.log('Wrote robots.txt from robots.template.txt');
}
