#!/usr/bin/env node
// Builds the project site in docs/ from the example specs: docs/index.html (landing page,
// playground and gallery; the page itself is scripts/site/), docs/site.js, a copy of the
// renderer in docs/lib/ for the playground, and docs/examples/<name>.svg. With --png, also
// docs/img/<name>.png at 2x for the README (needs Chrome, Chromium, Edge or Playwright); shrink
// them afterwards with `python3 scripts/optimize-png.py docs/img` (Pillow, lossless-looking).
// The makeover frames, docs/img/makeover-<step>.webp, come from scripts/readme/makeover.py.
//
//   node scripts/build-gallery.mjs [--png] [--only name,name]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, darkVariant, VERSION } from '../skills/chart-taste/scripts/lib/index.mjs';
import { svgToPng } from '../skills/chart-taste/scripts/lib/png.mjs';
import { sitePage, KIND, jobOf } from './site/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examples = path.join(root, 'skills/chart-taste/assets/examples');
const docs = path.join(root, 'docs');
const args = process.argv.slice(2);
const png = args.includes('--png');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;

// The order people see them in: the strongest and most common forms first.
const ORDER = [
  'line-solar-overtakes-wind', 'bar-solar-share', 'kpi-2025', 'slope-netherlands-solar',
  'scatter-gdp-co2', 'waterfall-2025', 'line-uk-coal', 'dumbbell-co2-2005',
  'beeswarm-solar', 'treemap-co2', 'facet-solar', 'bump-solar-rank',
  'area-fossil-share', 'waffle-wind-solar', 'donut-fossil', 'parts-world-mix',
  'lollipop-solar-added', 'dot-carbon-intensity', 'table-solar', 'column-solar-doubled',
  'heatmap-solar', 'histogram-co2', 'bubble-india-us', 'line-china-eu-co2',
  'pyramid-wind-solar', 'strip-solar-years', 'pie-asia', 'waffle-low-carbon',
  'column-korea-solar-ko', 'parts-korea-ko', 'column-stacked-revenue', 'bar-grouped-ai-agents',
  'range-salary', 'histogram-latency', 'calendar-commits',
];

// PNGs (2x) for the README and social posts; the site itself uses the SVGs.
const README_PNG = new Set([
  'line-solar-overtakes-wind', 'bar-solar-share', 'kpi-2025', 'slope-netherlands-solar',
  'scatter-gdp-co2', 'waterfall-2025', 'dumbbell-co2-2005', 'beeswarm-solar', 'facet-solar',
  'treemap-co2', 'waffle-wind-solar', 'table-solar', 'line-uk-coal', 'heatmap-solar',
  'column-korea-solar-ko', 'parts-korea-ko',
]);
const DARK_PNG = new Set(['line-solar-overtakes-wind', 'kpi-2025', 'scatter-gdp-co2']);

// The site draws its charts at the width of a gallery column on a desktop screen, so they are shown
// as drawn there; site.js redraws them for narrower or wider columns. docs/examples/ keeps 680.
const SITE_WIDTH = 540;
const hasSize = (spec) => spec.size != null || spec.width != null || spec.height != null;

const names = fs.readdirSync(examples).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
names.sort((a, b) => (ORDER.indexOf(a) + 1 || 999) - (ORDER.indexOf(b) + 1 || 999) || a.localeCompare(b));

const readFile = (p, base) => fs.readFileSync(path.resolve(base || examples, p), 'utf8');
fs.mkdirSync(path.join(docs, 'examples'), { recursive: true });
if (png) fs.mkdirSync(path.join(docs, 'img'), { recursive: true });

const items = [];
let problems = 0;
for (const name of names) {
  if (only && !only.includes(name)) continue;
  const spec = JSON.parse(fs.readFileSync(path.join(examples, `${name}.json`), 'utf8'));
  const ropts = { readFile, baseDir: examples };
  const light = render(spec, ropts);
  const dSpec = darkVariant(spec);
  const dark = dSpec ? render(dSpec, ropts) : null;
  const siteSpec = hasSize(spec) ? spec : { ...spec, size: { width: SITE_WIDTH } };
  const siteLight = siteSpec === spec ? light : render(siteSpec, ropts);
  const siteDark = !dSpec ? null : siteSpec === spec ? dark : render(darkVariant(siteSpec), ropts);
  const loud = [...light.warnings, ...siteLight.warnings].filter((w) => w.level !== 'info');
  if (loud.length) {
    problems++;
    console.log(`${name}: ${[...new Set(loud.map((w) => `${w.code} ${w.message}`))].join('; ')}`);
  }
  const illustrative = /illustrative|simulated|made up/i.test(spec.source ?? '');
  const type = light.meta.type;
  const kind = spec.facet ? `Small multiples, ${KIND[type].toLowerCase()}` : KIND[type] ?? type;
  items.push({ name, type, kind, job: jobOf(type), light: siteLight, dark: siteDark, spec, note: illustrative ? 'Illustrative data.' : '' });
  fs.writeFileSync(path.join(docs, 'examples', `${name}.svg`), light.svg);
  if (png && README_PNG.has(name)) {
    await svgToPng(light.svg, { width: light.width, height: light.height, scale: 2, out: path.join(docs, 'img', `${name}.png`) });
    if (dark && DARK_PNG.has(name)) await svgToPng(dark.svg, { width: dark.width, height: dark.height, scale: 2, out: path.join(docs, 'img', `${name}-dark.png`) });
  }
}

// The renderer, as the browser loads it: every library module but png.mjs (Node only).
function copyLib(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name), dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyLib(src, dst);
    else if (entry.name.endsWith('.mjs') && entry.name !== 'png.mjs') fs.copyFileSync(src, dst);
  }
}

if (only) console.log(`rendered ${items.length} chart(s); docs/index.html left as it was (--only)`);
else {
  const site = path.join(root, 'scripts/site');
  const html = sitePage({
    items,
    specs: Object.fromEntries(items.map((it) => [it.name, it.spec])),
    version: VERSION,
    css: fs.readFileSync(path.join(site, 'site.css'), 'utf8'),
    playground: 'bar-solar-share',
  });
  fs.writeFileSync(path.join(docs, 'index.html'), html);
  fs.copyFileSync(path.join(site, 'site.js'), path.join(docs, 'site.js'));
  fs.rmSync(path.join(docs, 'lib'), { recursive: true, force: true });
  copyLib(path.join(root, 'skills/chart-taste/scripts/lib'), path.join(docs, 'lib'));
  fs.writeFileSync(path.join(docs, '.nojekyll'), '');   // GitHub Pages serves docs/ as it is
  console.log(`wrote docs/index.html with ${items.length} charts${png ? ' and PNGs in docs/img' : ''}${problems ? `; ${problems} with warnings` : ''}`);
}
process.exit(problems ? 1 : 0);
