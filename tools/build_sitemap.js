/**
 * Writes sitemap.xml at repo root for GitHub Pages, and robots.txt from robots.template.txt.
 * - One canonical URL (hash-only SPA sections are not separate sitemap URLs; Google ignores fragments).
 * - hreflang alternates: en on /, fr on /?lang=fr (matches head bootstrap + language.ts).
 * - Google Image extension for key brand images on that page.
 *
 * Public URL prefix: tools/site-public-url.js (SITE_PUBLIC_URL env override).
 *
 * Run: node tools/build_sitemap.js
 * Invoked from npm run build / build:pages after HTML+i18n.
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
    title: 'THE DISCORDING TALES - weird ethno-science-fantasy Action RPG',
  },
  {
    loc: `${BASE}/assets/og/tdt-brand-square-600.jpg`,
    title: 'THE DISCORDING TALES - brand image (square)',
  },
  {
    loc: `${BASE}/assets/og/og-tdt-600x315.jpg`,
    title: 'THE DISCORDING TALES - share preview (600x315)',
  },
  {
    loc: `${BASE}/assets/icons/android-chrome-512x512.png`,
    title: 'THE DISCORDING TALES - site symbol icon',
  },
  {
    loc: `${BASE}/favicon.ico`,
    title: 'THE DISCORDING TALES - favicon',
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

  const legalPages = [
    { path: '/site/', priority: '0.95', changefreq: 'weekly', langs: ['en', 'fr'], frQuery: true },
    { path: '/privacy/', priority: '0.3', changefreq: 'yearly', langs: ['en', 'fr', 'de'] },
    { path: '/impressum/', priority: '0.3', changefreq: 'yearly', langs: ['en', 'fr', 'de'] },
  ];
  const legalBlocks = legalPages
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

  /** Indexable SEO pages from build_seo_*.js manifests (not hash SPA fragments). */
  const seoManifestDirs = ['lore', 'world', 'guide', 'compare', 'character-sheet', 'tabletop', 'rules'];
  const seoPaths = [];
  for (const dir of seoManifestDirs) {
    const manifestPath = path.join(root, dir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) continue;
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (Array.isArray(manifest.paths)) seoPaths.push(...manifest.paths);
  }
  const hubPriority = new Set([
    '/lore/',
    '/world/',
    '/world/peoples/',
    '/world/origins/',
    '/guide/',
    '/guide/ethno-science-fantasy/',
    '/guide/morrowind-immersive-sim-action-rpg/',
    '/compare/',
    '/compare/morrowind-like-action-rpg/',
    '/compare/weird-fantasy-ttrpg/',
    '/character-sheet/',
    '/tabletop/',
    '/rules/',
    '/rules/attributes/',
  ]);
  const loreBlocks = [...new Set(seoPaths)]
    .map((p) => {
      const rel = p.endsWith('/') ? p : `${p}/`;
      const normalized = `${BASE}${rel}`;
      const isHub = hubPriority.has(rel);
      return `  <url>
    <loc>${normalized}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${isHub ? 'weekly' : 'monthly'}</changefreq>
    <priority>${isHub ? '0.85' : '0.7'}</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${normalized}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${normalized}"/>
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
${legalBlocks}
${loreBlocks}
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
