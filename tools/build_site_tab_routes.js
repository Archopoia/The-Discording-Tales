/**
 * Thin crawlable URLs under /site/<tab>/ that open the matching full-site tab.
 * No duplicated standalone article text — only a short gate that hands off to /site/#…
 *
 * Run: node tools/build_site_tab_routes.js
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getSitePublicBase } from './site-public-url.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const BASE = getSitePublicBase();

/** @type {{ slug: string; hash: string; title: string; description: string }[]} */
const ROUTES = [
  {
    slug: 'peoples',
    hash: 'peoples',
    title: 'Peoples | The Discording Tales',
    description: 'Ten alien peoples of The Discording Tales — open in the full site.',
  },
  {
    slug: 'lore',
    hash: 'universe-lore',
    title: 'Lore | The Discording Tales',
    description: 'Universe lore of The Discording Tales — open in the full site.',
  },
  {
    slug: 'tabletop',
    hash: 'tabletop',
    title: 'Tabletop | The Discording Tales',
    description: 'Tabletop rules and book tools for The Discording Tales — open in the full site.',
  },
  {
    slug: 'sheet',
    hash: 'sheet',
    title: 'Character sheet | The Discording Tales',
    description: 'Browser character sheet for The Discording Tales — open in the full site.',
  },
  {
    slug: 'pitch',
    hash: 'pitch',
    title: 'Pitch | The Discording Tales',
    description: 'Pitch for The Discording Tales Action RPG — open in the full site.',
  },
  {
    slug: 'about',
    hash: 'about',
    title: 'About | The Discording Tales',
    description: 'About The Discording Tales — open in the full site.',
  },
];

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shell(route) {
  const canonical = `${BASE}/site/${route.slug}/`;
  const target = `${BASE}/site/#${route.hash}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>${esc(route.title)}</title>
  <meta name="description" content="${esc(route.description)}"/>
  <meta name="robots" content="index, follow"/>
  <link rel="canonical" href="${esc(canonical)}"/>
  <meta http-equiv="refresh" content="0;url=${esc(target)}"/>
  <script>location.replace(${JSON.stringify(target)});</script>
</head>
<body>
  <p><a href="${esc(target)}">${esc(route.title.split('|')[0].trim())} — open in the full site</a></p>
</body>
</html>
`;
}

function build() {
  const paths = [];
  for (const route of ROUTES) {
    const dir = path.join(root, 'site', route.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), shell(route), 'utf8');
    paths.push(`/site/${route.slug}/`);
  }
  const manifest = {
    generatedAt: new Date().toISOString(),
    paths,
  };
  fs.writeFileSync(path.join(root, 'site', 'tab-routes.manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log('Built site tab routes:', paths.join(', '));
}

build();
