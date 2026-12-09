#!/usr/bin/env node
// Builds the project site in docs/ from the example specs: docs/index.html (the gallery, light
// and dark, every spec one click away) and docs/examples/<name>.svg. With --png, also
// docs/img/<name>.png at 2x for the README (needs Chrome, Chromium, Edge or Playwright); shrink
// them afterwards with `python3 scripts/optimize-png.py docs/img` (Pillow, lossless-looking).
//
//   node scripts/build-gallery.mjs [--png] [--only name,name]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, darkVariant, galleryHTML, VERSION } from '../skills/chart-taste/scripts/lib/index.mjs';
import { svgToPng } from '../skills/chart-taste/scripts/lib/png.mjs';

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
  const lightSpec = !spec.theme || spec.theme === 'auto' ? { ...spec, theme: 'paper' } : spec;
  const light = render(lightSpec, { readFile, baseDir: examples });
  const dSpec = darkVariant(lightSpec);
  const dark = dSpec ? render(dSpec, { readFile, baseDir: examples }) : null;
  const loud = light.warnings.filter((w) => w.level !== 'info');
  if (loud.length) {
    problems++;
    console.log(`${name}: ${loud.map((w) => `${w.code} ${w.message}`).join('; ')}`);
  }
  const illustrative = /illustrative|simulated|made up/i.test(spec.source ?? '');
  items.push({ name, type: light.meta.type, light, dark, spec, note: illustrative ? 'Illustrative data.' : '' });
  fs.writeFileSync(path.join(docs, 'examples', `${name}.svg`), light.svg);
  if (png && README_PNG.has(name)) {
    await svgToPng(light.svg, { width: light.width, height: light.height, scale: 2, out: path.join(docs, 'img', `${name}.png`) });
    if (dark && DARK_PNG.has(name)) await svgToPng(dark.svg, { width: dark.width, height: dark.height, scale: 2, out: path.join(docs, 'img', `${name}-dark.png`) });
  }
}

const header = `<header class="top">
<div>
<h1>chart-taste</h1>
<p>Charts that state the finding. An Agent Skill and a zero-dependency renderer that give any coding agent a newsroom's chart taste: the title says what happened, the point is in color and the rest is gray, labels sit on the data, and nothing is there that doesn't help. Every chart below is a JSON spec rendered to SVG; open "Spec" to copy one.</p>
<p class="install"><code>npx skills add yulmucoffee/chart-taste</code> · <a href="https://github.com/yulmucoffee/chart-taste">GitHub</a> · v${VERSION}</p>
</div>
<button class="theme" id="ct-theme" type="button">Light / dark</button>
</header>`;
const footer = `<p>Data: Our World in Data (Ember; Energy Institute Statistical Review of World Energy; Global Carbon Budget; Maddison Project Database). Every headline is checked against the data by <code>scripts/examples/build.py</code> before it is written. Charts marked "Illustrative data" use made-up numbers. MIT licensed.</p>`;

let html = galleryHTML(items, { title: 'chart-taste: charts that state the finding', header, footer });
html = html.replace('</style>', `.install code{font:13px/1 "JetBrains Mono","SF Mono",Menlo,Consolas,monospace;background:rgba(127,127,127,.12);padding:4px 8px;border-radius:5px}
header.top p+p{margin-top:12px}
</style>
<meta name="description" content="Newsroom-grade charts from any coding agent: an Agent Skill plus a zero-dependency SVG renderer.">
<meta property="og:title" content="chart-taste">
<meta property="og:description" content="Charts that state the finding. An Agent Skill plus a zero-dependency SVG chart renderer.">
<meta property="og:image" content="https://yulmucoffee.github.io/chart-taste/img/social.png">`);
if (only) console.log(`rendered ${items.length} chart(s); docs/index.html left as it was (--only)`);
else {
  fs.writeFileSync(path.join(docs, 'index.html'), html);
  fs.writeFileSync(path.join(docs, '.nojekyll'), '');   // GitHub Pages serves docs/ as it is
  console.log(`wrote docs/index.html with ${items.length} charts${png ? ' and PNGs in docs/img' : ''}${problems ? `; ${problems} with warnings` : ''}`);
}
process.exit(problems ? 1 : 0);
