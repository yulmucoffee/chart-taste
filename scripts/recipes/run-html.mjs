#!/usr/bin/env node
// Renders the ```html and ```jsx blocks of a recipe in Chromium and saves a PNG of each,
// so the code in the docs is known to run and can be looked at.
//
//   node scripts/recipes/run-html.mjs <recipe.md | page.html>... [-o outdir] [--scale 2]
//
// CDN URLs (cdn.jsdelivr.net/npm/..., unpkg.com/...) are served from scripts/recipes/node_modules
// (npm install there first), so the run is offline and the versions are the ones pinned in
// package.json. cdn.plot.ly, which only the pages written by plotly's Python write_html link to,
// is served from that Python package's own copy of plotly.js: the version its figures were
// written for. Any other network request fails the page.
// A ```jsx block must `export default` a React component; it is bundled with esbuild.
// Each output is named after the recipe and the first word of the heading above its block
// (chartjs-line.png, chartjs-bar.png). run-recipes.mjs runs this and the Python blocks too.
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const modules = path.join(here, 'node_modules');

function playwright() {
  for (const base of [import.meta.url, path.join(process.cwd(), 'noop.js')]) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  console.error('Playwright is needed: npm install --prefix scripts/recipes, then\n' +
    '  npx --prefix scripts/recipes playwright install chromium');
  process.exit(2);
}

// --- which local file answers a CDN URL --------------------------------------------------
let plotlyJs;
function plotlyFile() {
  if (plotlyJs !== undefined) return plotlyJs;
  const python = process.env.PYTHON || 'python3';
  const r = spawnSync(python, ['-c', 'import plotly, os; print(os.path.join(os.path.dirname(plotly.__file__), "package_data", "plotly.min.js"))'], { encoding: 'utf8' });
  const p = r.stdout?.trim();
  plotlyJs = p && fs.existsSync(p) ? p : null;
  if (!plotlyJs) {
    const npm = path.join(modules, 'plotly.js-dist-min', 'plotly.min.js');
    plotlyJs = fs.existsSync(npm) ? npm : null;
  }
  return plotlyJs;
}

export function localFor(url) {
  const u = new URL(url);
  if (u.hostname === 'cdn.plot.ly') return plotlyFile();
  if (u.hostname !== 'cdn.jsdelivr.net' && u.hostname !== 'unpkg.com') return null;
  const p = decodeURIComponent(u.pathname).replace(/^\/npm\//, '/').slice(1);
  const m = p.match(/^((?:@[^/@]+\/)?[^/@]+)(?:@[^/]*)?(?:\/(.*))?$/);
  if (!m) return null;
  const [, name, rest] = m;
  const dir = path.join(modules, name);
  if (!fs.existsSync(path.join(dir, 'package.json'))) return null;
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const file = rest && !rest.startsWith('+esm') ? rest : (pkg.jsdelivr || pkg.unpkg || pkg.browser || pkg.main);
  const full = path.join(dir, typeof file === 'string' ? file : 'index.js');
  return fs.existsSync(full) ? full : null;
}

// --- recipe blocks -------------------------------------------------------------------------
export function blocks(md) {
  const out = [];
  let heading = 'chart';
  const re = /^(#{2,3}) (.+)$|^```(html|jsx)\n([\s\S]*?)^```$/gm;
  for (const m of md.matchAll(re)) {
    if (m[1]) { heading = m[2]; continue; }
    out.push({ lang: m[3], code: m[4], heading });
  }
  return out;
}

function slug(heading, taken) {
  const base = (heading.toLowerCase().match(/[a-z0-9]+/) || ['chart'])[0];
  let name = base, i = 2;
  while (taken.has(name)) name = `${base}-${i++}`;
  taken.add(name);
  return name;
}

async function bundleJsx(code, file) {
  let esbuild;
  try { esbuild = require('esbuild'); } catch {
    throw new Error('esbuild is needed for ```jsx blocks: npm install --prefix scripts/recipes');
  }
  fs.writeFileSync(file + '.jsx', code);
  const entry = file + '.entry.jsx';
  fs.writeFileSync(entry, `import React from 'react';\nimport { createRoot } from 'react-dom/client';\nimport Chart from ${JSON.stringify('./' + path.basename(file) + '.jsx')};\ncreateRoot(document.getElementById('root')).render(<Chart />);\n`);
  await esbuild.build({
    entryPoints: [entry], bundle: true, outfile: file + '.js', format: 'iife', jsx: 'automatic',
    nodePaths: [modules], logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' },
  });
  fs.rmSync(entry);
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0}</style></head><body><div id="root"></div><script src="${path.basename(file)}.js"></script></body></html>`;
}

/** Writes a page for each html/jsx block of a recipe into `out`: [{ html, name }]. */
export async function pagesFromRecipe(file, out) {
  const lib = path.basename(file, '.md');
  const taken = new Set();
  const pages = [];
  for (const b of blocks(fs.readFileSync(file, 'utf8'))) {
    const name = `${lib}-${slug(b.heading, taken)}`;
    const base = path.join(out, name);
    const html = b.lang === 'jsx' ? await bundleJsx(b.code, base) : b.code;
    fs.writeFileSync(base + '.html', html);
    pages.push({ html: base + '.html', name });
  }
  return pages;
}

// --- render ----------------------------------------------------------------------------------
async function shoot(browser, htmlFile, pngFile, scale) {
  const page = await browser.newPage({ viewport: { width: 760, height: 600 }, deviceScaleFactor: scale });
  const problems = [];
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    const local = localFor(url);
    if (local) return route.fulfill({ path: local, contentType: local.endsWith('.css') ? 'text/css' : 'application/javascript' });
    problems.push(`blocked request: ${url}`);
    return route.abort();
  });
  await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  let target;   // the chart's frame: a recipe's <figure>, else what a library wrote
  for (const sel of ['figure', '#root > *', '.vega-embed', '.plotly-graph-div', 'body']) {
    if ((target = await page.$(sel))) break;
  }
  const box = await target.boundingBox();
  if (!box || box.width < 50 || box.height < 50) problems.push('nothing visible was drawn');
  const drawn = await page.evaluate(() => {
    const c = [...document.querySelectorAll('canvas, svg')];
    return c.some((el) => { const r = el.getBoundingClientRect(); return r.width > 100 && r.height > 50; });
  });
  if (!drawn) problems.push('no chart (canvas or svg larger than 100x50) on the page');
  await target.screenshot({ path: pngFile });
  await page.close();
  return problems;
}

/** Screenshots each page to `out/<name>.png`: [{ name, png, problems }]. */
export async function renderPages(pages, { out, scale = 2 }) {
  const { chromium } = playwright();
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const p of pages) {
      const png = path.join(out, p.name + '.png');
      results.push({ name: p.name, png, problems: await shoot(browser, p.html, png, scale) });
    }
  } finally {
    await browser.close();
  }
  return results;
}

export function parseArgs(argv) {
  const opts = { files: [], out: path.join(here, 'out'), scale: 2 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '-o') opts.out = path.resolve(argv[++i]);
    else if (argv[i] === '--scale') opts.scale = Number(argv[++i]);
    else opts.files.push(argv[i]);
  }
  return opts;
}

export function report(results) {
  let failed = 0;
  for (const r of results) {
    if (r.problems.length) { failed++; console.log(`FAIL ${r.name}\n  ${r.problems.join('\n  ')}`); }
    else console.log(`ok   ${r.name} -> ${path.relative(process.cwd(), r.png)}`);
  }
  return failed;
}

async function main(argv) {
  const { files, out, scale } = parseArgs(argv);
  if (!files.length) {
    console.error('usage: node scripts/recipes/run-html.mjs <recipe.md | page.html>... [-o outdir] [--scale 2]');
    return 2;
  }
  fs.mkdirSync(out, { recursive: true });
  const pages = [];
  for (const f of files) {
    if (f.endsWith('.html')) pages.push({ html: path.resolve(f), name: path.basename(f, '.html') });
    else pages.push(...await pagesFromRecipe(f, out));
  }
  return report(await renderPages(pages, { out, scale })) ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(e); process.exit(1); });
}
