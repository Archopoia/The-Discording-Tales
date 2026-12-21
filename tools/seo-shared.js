/**
 * Shared helpers for indexable SEO HTML pages (lore, peoples, guides).
 */
import fs from 'fs';
import path from 'path';
import { getSitePublicBase } from './site-public-url.js';

export const BASE = getSitePublicBase();

export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Project rule: no em dash; normalize en/em dashes in generated copy. */
export function noEmDash(s) {
  return String(s)
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, ' - ')
    .replace(/\s+-\s+/g, ' - ');
}

export function plainText(html) {
  return noEmDash(
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

export function metaDescription(...parts) {
  const raw = noEmDash(
    parts
      .filter(Boolean)
      .map((p) => String(p).trim())
      .map((p) => (/[.!?]$/.test(p) ? p : `${p}.`))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  if (raw.length <= 158) return raw;
  return `${raw.slice(0, 155).replace(/\s+\S*$/, '')}...`;
}

export function resolveI18n(str, dict) {
  return noEmDash(
    String(str || '')
      .replace(/\{\{i18n:([^}]+)\}\}/g, (_, k) => dict[k] ?? '')
      .replace(/\{\{i18n-title:([^}]+)\}\}/g, (_, k) => dict[k] ?? '')
      .replace(/\{\{i18n-aria:[^}]+\}\}/g, ''),
  );
}

const BREADCRUMB_SEGMENT_LABELS = {
  world: 'World',
  peoples: 'Peoples',
  origins: 'Origins',
  lore: 'Lore',
  guide: 'Guides',
  'ethno-science-fantasy': 'Ethno-science-fantasy',
  'morrowind-immersive-sim-action-rpg': 'Morrowind / immersive sim',
  compare: 'Compare',
  'weird-fantasy-ttrpg': 'Weird fantasy TTRPGs',
  'morrowind-like-action-rpg': 'Morrowind-like Action RPGs',
  rules: 'Rules',
  attributes: 'Attributes',
  tabletop: 'Tabletop book',
  'character-sheet': 'Character sheet',
};

/**
 * @param {string} canonical
 * @param {string} pageTitle
 * @returns {{ name: string, url: string }[]}
 */
export function breadcrumbsFromCanonical(canonical, pageTitle) {
  let pathname = '/';
  try {
    pathname = new URL(canonical).pathname;
  } catch {
    pathname = String(canonical || '/').replace(/^https?:\/\/[^/]+/i, '') || '/';
  }
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (!parts.length) return [];
  const crumbs = [{ name: 'Home', url: `${BASE}/` }];
  let acc = '';
  const leaf = String(pageTitle || '')
    .split('|')[0]
    .trim();
  for (let i = 0; i < parts.length; i++) {
    const seg = parts[i];
    acc += `/${seg}`;
    const isLast = i === parts.length - 1;
    const name = isLast
      ? leaf || BREADCRUMB_SEGMENT_LABELS[seg] || seg
      : BREADCRUMB_SEGMENT_LABELS[seg] || seg.replace(/-/g, ' ');
    crumbs.push({ name, url: `${BASE}${acc}/` });
  }
  return crumbs;
}

export function breadcrumbListJsonLd(crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.url,
    })),
  };
}

/**
 * @param {{ title: string, description: string, canonical: string, jsonLd: string, bodyHtml: string, navExtra?: string, ctaPrimaryHref?: string, ctaPrimaryLabel?: string, ogType?: string, breadcrumbs?: { name: string, url: string }[] | false }} opts
 */
export function pageShell(opts) {
  const {
    title,
    description,
    canonical,
    jsonLd,
    bodyHtml,
    navExtra = '',
    ctaPrimaryHref = `${BASE}/site/#peoples`,
    ctaPrimaryLabel = 'Open peoples in the world',
    ogType = 'article',
    breadcrumbs: breadcrumbsOpt,
  } = opts;

  const crumbs =
    breadcrumbsOpt === false
      ? []
      : Array.isArray(breadcrumbsOpt) && breadcrumbsOpt.length
        ? breadcrumbsOpt
        : breadcrumbsFromCanonical(canonical, title);

  const crumbNav =
    crumbs.length > 1
      ? `<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs
          .map((c, i) => {
            const last = i === crumbs.length - 1;
            return last
              ? `<li aria-current="page">${esc(c.name)}</li>`
              : `<li><a href="${esc(c.url)}">${esc(c.name)}</a></li>`;
          })
          .join('')}</ol></nav>`
      : '';

  const jsonLdBlocks = [`<script type="application/ld+json">${jsonLd}</script>`];
  if (crumbs.length > 1) {
    jsonLdBlocks.push(
      `<script type="application/ld+json">${JSON.stringify(breadcrumbListJsonLd(crumbs))}</script>`,
    );
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}"/>
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"/>
  <meta name="author" content="The Discording Tales / Des Récits Discordants"/>
  <link rel="canonical" href="${esc(canonical)}"/>
  <link rel="alternate" href="${esc(canonical)}" hreflang="en"/>
  <link rel="alternate" href="${esc(canonical)}" hreflang="x-default"/>
  <meta property="og:title" content="${esc(title)}"/>
  <meta property="og:description" content="${esc(description)}"/>
  <meta property="og:type" content="${esc(ogType)}"/>
  <meta property="og:url" content="${esc(canonical)}"/>
  <meta property="og:site_name" content="THE DISCORDING TALES"/>
  <meta property="og:locale" content="en_US"/>
  <meta property="og:image" content="${esc(BASE)}/assets/og-tdt-1200x630.jpg"/>
  <meta name="twitter:card" content="summary_large_image"/>
  <meta name="twitter:title" content="${esc(title)}"/>
  <meta name="twitter:description" content="${esc(description)}"/>
  <meta name="twitter:image" content="${esc(BASE)}/assets/og-tdt-1200x630.jpg"/>
  <meta name="theme-color" content="#5a1f1f"/>
  <link rel="icon" href="${esc(BASE)}/assets/icons/favicon-48x48.png" type="image/png" sizes="48x48"/>
  <link rel="icon" href="${esc(BASE)}/favicon.ico" sizes="48x48"/>
  <script src="${esc(BASE)}/assets/js/tdt-ga.js" defer></script>
  ${jsonLdBlocks.join('\n  ')}
  <style>
    :root { color-scheme: light only; --bg:#1a0f10; --ink:#f3e6d8; --muted:#c9b4a0; --gold:#c9a227; --line:rgba(201,162,39,.35); }
    * { box-sizing: border-box; }
    body { margin:0; font-family: Georgia, "Times New Roman", serif; background: radial-gradient(1200px 600px at 50% -10%, #3a1a1c, var(--bg)); color: var(--ink); line-height: 1.65; }
    a { color: var(--gold); }
    .wrap { max-width: 44rem; margin: 0 auto; padding: 1.5rem 1.25rem 4rem; }
    .site-bar { display:flex; flex-wrap:wrap; gap:.75rem 1.25rem; align-items:baseline; margin-bottom: 1rem; padding-bottom: .75rem; border-bottom: 1px solid var(--line); font-size: .95rem; }
    .site-bar .brand { font-weight: 700; letter-spacing: .04em; text-decoration: none; color: var(--ink); }
    .crumbs { margin: 0 0 1.25rem; font-size: .88rem; color: var(--muted); }
    .crumbs ol { list-style: none; display: flex; flex-wrap: wrap; gap: .35rem .5rem; margin: 0; padding: 0; align-items: center; }
    .crumbs li:not(:last-child)::after { content: "/"; margin-left: .5rem; opacity: .55; }
    .crumbs a { color: var(--muted); text-decoration: none; }
    .crumbs a:hover { color: var(--gold); }
    .crumbs [aria-current="page"] { color: var(--ink); }
    .kicker { color: var(--muted); font-size: .85rem; text-transform: uppercase; letter-spacing: .08em; margin: 0 0 .5rem; }
    h1 { font-size: clamp(1.6rem, 4vw, 2.2rem); line-height: 1.2; margin: 0 0 1rem; }
    h2 { font-size: 1.25rem; margin: 2rem 0 .75rem; }
    h3 { font-size: 1.1rem; margin: 1.5rem 0 .5rem; }
    .lede { color: var(--muted); font-size: 1.05rem; margin: 0 0 1.5rem; }
    article :is(p, li) { font-size: 1.05rem; }
    article ul { padding-left: 1.2rem; }
    .meta-chip { display:inline-block; margin: 0 .5rem .5rem 0; padding: .2rem .55rem; border: 1px solid var(--line); color: var(--muted); font-size: .85rem; }
    table { width: 100%; border-collapse: collapse; margin: .75rem 0 1.25rem; font-size: .95rem; }
    th, td { border: 1px solid var(--line); padding: .4rem .55rem; text-align: left; }
    th { color: var(--muted); font-weight: 600; }
    .race { margin: 0 0 1.75rem; padding-bottom: 1.25rem; border-bottom: 1px solid var(--line); }
    .race:last-child { border-bottom: 0; }
    .cta { margin: 2.5rem 0 0; padding: 1.25rem; border: 1px solid var(--line); background: rgba(0,0,0,.25); }
    .cta p { margin: 0 0 .75rem; color: var(--muted); }
    .cta .row { display:flex; flex-wrap:wrap; gap: .75rem; }
    .btn { display:inline-block; padding: .55rem 1rem; border: 1px solid var(--gold); color: var(--ink); text-decoration:none; background: rgba(201,162,39,.12); }
    .btn-ghost { border-color: var(--line); background: transparent; }
    .list { list-style: none; padding: 0; margin: 1.5rem 0 0; }
    .list li { margin: 0 0 .85rem; padding-bottom: .85rem; border-bottom: 1px solid var(--line); }
    .list a { text-decoration: none; font-size: 1.1rem; }
    .list p { margin: .35rem 0 0; color: var(--muted); font-size: .95rem; }
    .origin-list li { border-bottom: 0; padding-bottom: 0; margin-bottom: 1rem; }
    .origin-list a { display: flex; gap: 1rem; align-items: center; color: inherit; }
    .origin-list a:hover strong { color: var(--gold); }
    .origin-thumb { width: 5.5rem; height: 5.5rem; object-fit: contain; object-position: center bottom; background: transparent; border-radius: 4px; flex: 0 0 auto; }
    .origin-thumb--yums { width: calc(5.5rem * 0.8); height: calc(5.5rem * 0.8); }
    .origin-thumb--beingsts { width: calc(5.5rem * 1.2); height: calc(5.5rem * 1.2); }
    .origin-list__text strong { display: block; color: var(--gold); font-size: 1.15rem; }
    .origin-hero { margin: 0 0 1.5rem; padding: 0; background: transparent; text-align: center; }
    .origin-hero img { display: block; width: 100%; max-width: 28rem; height: auto; margin: 0 auto; object-fit: contain; }
    .origin-hero--yums img { width: min(80%, calc(28rem * 0.8)); max-width: calc(28rem * 0.8); }
    .origin-hero--beingsts img { width: min(120%, calc(28rem * 1.2)); max-width: none; margin-left: 50%; transform: translateX(-50%); }
    .related { display:flex; flex-wrap:wrap; gap: .5rem .85rem; margin: .75rem 0 0; }
    footer { margin-top: 3rem; color: var(--muted); font-size: .85rem; }
    footer a { margin-right: .35rem; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="site-bar" aria-label="Site">
      <a class="brand" href="${esc(BASE)}/">THE DISCORDING TALES</a>
      <a href="${esc(BASE)}/world/peoples/">Peoples</a>
      <a href="${esc(BASE)}/lore/">Lore</a>
      <a href="${esc(BASE)}/rules/">Rules</a>
      <a href="${esc(BASE)}/guide/">Guides</a>
      <a href="${esc(BASE)}/compare/">Compare</a>
      <a href="${esc(BASE)}/tabletop/">Tabletop</a>
      <a href="${esc(BASE)}/site/">Full site</a>
      ${navExtra}
    </nav>
    ${crumbNav}
    ${bodyHtml}
    <aside class="cta" aria-label="Continue">
      <p>Explore the living world in the full site, or follow the launch.</p>
      <div class="row">
        <a class="btn" href="${esc(ctaPrimaryHref)}">${esc(ctaPrimaryLabel)}</a>
        <a class="btn btn-ghost" href="https://discord.gg/a4GSWYVH7V" rel="noopener noreferrer">Discord</a>
        <a class="btn btn-ghost" href="https://www.kickstarter.com/projects/1410517588/the-discording-tales-tabletop-rpg-and-worldlore" rel="noopener noreferrer">Kickstarter</a>
      </div>
    </aside>
    <footer>
      <p>The Discording Tales / Des Récits Discordants - weird ethno-science-fantasy first-person immersive sim Action RPG &amp; tabletop book. Built for people still waiting on another Morrowind.</p>
      <p>
        <a href="${esc(BASE)}/">Landing</a> ·
        <a href="${esc(BASE)}/world/peoples/">Peoples</a> ·
        <a href="${esc(BASE)}/world/origins/">Origins</a> ·
        <a href="${esc(BASE)}/lore/">Lore</a> ·
        <a href="${esc(BASE)}/rules/">Rules</a> ·
        <a href="${esc(BASE)}/guide/ethno-science-fantasy/">Ethno guide</a> ·
        <a href="${esc(BASE)}/guide/morrowind-immersive-sim-action-rpg/">Morrowind / imsim</a> ·
        <a href="${esc(BASE)}/compare/weird-fantasy-ttrpg/">Weird TTRPG</a> ·
        <a href="${esc(BASE)}/compare/morrowind-like-action-rpg/">Morrowind-like ARPG</a> ·
        <a href="${esc(BASE)}/tabletop/">Tabletop book</a> ·
        <a href="${esc(BASE)}/character-sheet/">Character sheet</a> ·
        <a href="${esc(BASE)}/privacy/">Privacy</a> ·
        <a href="${esc(BASE)}/impressum/">Impressum</a>
      </p>
    </footer>
  </div>
</body>
</html>
`;
}

export function writeManifestFile(outDir, paths) {
  fs.mkdirSync(outDir, { recursive: true });
  const manifest = {
    generatedAt: new Date().toISOString(),
    paths: [...new Set(paths)],
  };
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
}

/**
 * Static redirect page for GitHub Pages (no true 301). Canonical + refresh to target.
 * @param {{ to: string, title?: string }} opts
 */
export function redirectShell(opts) {
  const to = opts.to;
  const title = opts.title || 'Moved';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>${esc(title)}</title>
  <link rel="canonical" href="${esc(to)}"/>
  <meta name="robots" content="noindex, follow"/>
  <meta http-equiv="refresh" content="0;url=${esc(to)}"/>
  <script>location.replace(${JSON.stringify(to)});</script>
</head>
<body>
  <p>This page moved to <a href="${esc(to)}">${esc(to)}</a>.</p>
</body>
</html>
`;
}

/** Legacy FR book slug → EN SEO slug (peoples). Same-value keys are no-ops. */
export const PEOPLE_EN_SLUG = {
  aristois: 'aristese',
  griscribes: 'greyscribes',
  navillis: 'navillis',
  meridiens: 'meridians',
  'hauts-ylfes': 'great-ylves',
  'ylfes-pales': 'pale-ylves',
  'ylfes-des-lacs': 'lake-ylves',
  iqqars: 'iqqars',
  slaadeens: 'slaadeans',
  tchalkchais: 'tchalkchais',
};

/** Legacy origin folder → EN SEO slug. */
export const ORIGIN_EN_SLUG = {
  yommes: 'yums',
  yorres: 'yors',
  bestres: 'beingsts',
};

export function peopleSeoSlug(legacy) {
  return PEOPLE_EN_SLUG[legacy] || legacy;
}

export function originSeoSlug(legacy) {
  return ORIGIN_EN_SLUG[legacy] || legacy;
}

export function formatRaceBlurb(text) {
  const t = noEmDash(text || '').trim();
  if (!t) return '';
  const parts = t.split(/\n\n+/);
  return parts
    .map((p) => {
      const lines = p.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length === 1 && !lines[0].startsWith('•')) {
        return `<p>${esc(lines[0])}</p>`;
      }
      const bullets = lines.filter((l) => l.startsWith('•') || l.startsWith('-'));
      const prose = lines.filter((l) => !l.startsWith('•') && !l.startsWith('-'));
      let html = prose.map((l) => `<p>${esc(l)}</p>`).join('\n');
      if (bullets.length) {
        html += `<ul>${bullets.map((l) => `<li>${esc(l.replace(/^[•\-]\s*/, ''))}</li>`).join('')}</ul>`;
      }
      return html;
    })
    .join('\n');
}
